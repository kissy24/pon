export const POINTS = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233] as const
export const NAME_LIMIT = 32

export type Selection = { username: string; value: number }
export type Snapshot =
  { type: 'active-users'; data: string[] } | { type: 'update-selections'; data: Selection[] }

export function normalizeName(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const name = value.trim().normalize('NFC')
  if (
    !name ||
    name.length > NAME_LIMIT ||
    /[\p{Cc}\p{Bidi_Control}\p{Cs}]/u.test(name) ||
    !/[^\p{Cf}\p{Z}\p{M}]/u.test(name)
  )
    return null
  return name
}

export function isPoint(value: unknown): value is number {
  return POINTS.some((point) => point === value)
}

function isName(value: unknown): value is string {
  return typeof value === 'string' && normalizeName(value) === value
}

function isSelection(item: unknown): item is Selection {
  return (
    typeof item === 'object' &&
    item !== null &&
    'username' in item &&
    isName(item.username) &&
    'value' in item &&
    isPoint(item.value)
  )
}

export function readSnapshot(raw: unknown): Snapshot | null {
  if (typeof raw !== 'string') return null
  let message: unknown
  try {
    message = JSON.parse(raw)
  } catch {
    return null
  }
  if (!message || typeof message !== 'object' || !('type' in message) || !('data' in message))
    return null
  const { type, data } = message
  if (!Array.isArray(data)) return null
  if (type === 'active-users' && data.every(isName)) return { type, data }
  if (type === 'update-selections' && data.every(isSelection)) return { type, data }
  return null
}
