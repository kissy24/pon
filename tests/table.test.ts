import { expect, test } from 'bun:test'
import { summarize } from '../src/estimates'
import { isPoint, NAME_LIMIT, normalizeName, POINTS, readSnapshot, type Snapshot } from '../src/protocol'

test('normalizes display names without collapsing internal spaces or changing case', () => {
  expect(normalizeName('  cafe\u0301  森  ')).toBe('café  森')
  expect(normalizeName(' Alex ')).toBe('Alex')
  expect(normalizeName('🌳')).toBe('🌳')
  expect(normalizeName('z'.repeat(NAME_LIMIT))).toHaveLength(NAME_LIMIT)
})

test('rejects blank, invisible, malformed and overlong display names', () => {
  for (const input of [
    null,
    1,
    {},
    [],
    '',
    '   ',
    '\u200b',
    '\ud800',
    'A\nB',
    'a\u202eb',
    'x'.repeat(NAME_LIMIT + 1),
  ]) {
    expect(normalizeName(input)).toBeNull()
  }
})

test('only the twelve numeric estimates in the deck are valid', () => {
  expect(POINTS).toEqual([1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233])
  for (const value of POINTS) expect(isPoint(value)).toBe(true)
  for (const value of [0, '8', 4, -1, 0.5, 377, null, NaN]) expect(isPoint(value)).toBe(false)
})

test('the two room snapshots accept the expected shape, including a cleared vote list', () => {
  for (const message of [
    { type: 'active-users', data: ['Alex', '田中'] },
    { type: 'update-selections', data: [{ username: 'Alex', value: 8 }] },
    { type: 'update-selections', data: [] },
  ] satisfies Snapshot[]) {
    expect(readSnapshot(JSON.stringify(message))).toEqual(message)
  }
})

test('ignores unknown or malformed snapshots instead of rendering partial data', () => {
  for (const data of [
    '{',
    'null',
    null,
    '[]',
    '{"type":"active-users"}',
    '{"type":"active-users","data":[false]}',
    '{"type":"update-selections","data":[null]}',
    '{"type":"update-selections","data":[{"username":"Alex","value":4}]}',
    '{"type":"other","data":[]}',
  ])
    expect(readSnapshot(data)).toBeNull()
})

test('average waits for two votes and keeps one decimal place and the original size boundaries', () => {
  const result = (...points: number[]) =>
    summarize(points.map((value, i) => ({ username: String(i), value })))
  expect(result()).toBeNull()
  expect(result(1)).toBeNull()
  expect(result(1, 2, 5)).toEqual({ average: '2.7', size: 'S' })
  expect(result(5, 5)).toEqual({ average: '5.0', size: 'M' })
  expect(result(21, 21)).toEqual({ average: '21.0', size: 'L' })
  expect(result(89, 89)).toEqual({ average: '89.0', size: 'XL' })
})
