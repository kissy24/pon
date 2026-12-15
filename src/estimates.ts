import type { Selection } from './protocol'

export function summarize(selections: Selection[]) {
  if (selections.length < 2) return null
  const total = selections.reduce((sum, selection) => sum + selection.value, 0)
  const average = total / selections.length
  const size = average < 5 ? 'S' : average < 21 ? 'M' : average < 89 ? 'L' : 'XL'
  return { average: average.toFixed(1), size }
}
