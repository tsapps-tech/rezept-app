import { expect, test } from 'vitest'
import { duration, inputText, parseNumber, sumText } from './format'

test('Zahlen in deutscher Schreibweise', () => {
  expect(['78,4', '78.4', '1.250', '1.250,5', '0', ',5'].map(parseNumber)).toEqual([78.4, 78.4, 1250, 1250.5, 0, 0.5])
  expect(['', 'abc', '1,2,3', '-5', '0.125'].map(parseNumber)).toEqual([undefined, undefined, undefined, undefined, 0.125])
  expect(parseNumber(inputText(1250.5))).toBe(1250.5)
})

test('Unbekanntes und Unvollständiges ist erkennbar', () => {
  const text = (amount: number, missing: number, items: number) => sumText({ amount, missing, estimated: false }, String, items)
  expect(text(0, 2, 2)).toBe('–')
  expect(text(60, 1, 2)).toBe('mind. 60')
  expect(text(0, 0, 1)).toBe('0')
})

test('Dauer', () => {
  expect([duration(20), duration(60), duration(135)]).toEqual(['20\u00a0Min.', '1\u00a0Std.', '2\u00a0Std. 15\u00a0Min.'])
})
