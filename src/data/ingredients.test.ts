import { expect, test } from 'vitest'
import { parseAmount, parseIngredient, parseIngredients } from './ingredients'

const read = (line: string) => {
  const { amount, amountMax, unit, name, note } = parseIngredient(line)
  return [amount === undefined ? undefined : Math.round((amount) * 1000) / 1000, amountMax, unit, name, note]
}

test.each<[string, (string | number | undefined)[]]>([
  ['200 g Fusilli', [200, undefined, 'g', 'Fusilli', undefined]],
  ['200g Mehl', [200, undefined, 'g', 'Mehl', undefined]],
  ['1.000 g Kartoffeln', [1000, undefined, 'g', 'Kartoffeln', undefined]],
  ['1,5 kg Kürbis', [1.5, undefined, 'kg', 'Kürbis', undefined]],
  ['1 1/2 TL Salz', [1.5, undefined, 'TL', 'Salz', undefined]],
  ['1½ Tassen Reis', [1.5, undefined, 'Tasse', 'Reis', undefined]],
  ['½ Bund Petersilie', [0.5, undefined, 'Bund', 'Petersilie', undefined]],
  ['1/2 Zitrone', [0.5, undefined, undefined, 'Zitrone', undefined]],
  ['2-3 Möhren', [2, 3, undefined, 'Möhren', undefined]],
  ['2 bis 3 EL Olivenöl', [2, 3, 'EL', 'Olivenöl', undefined]],
  ['ca. 250 ml Milch', [250, undefined, 'ml', 'Milch', undefined]],
  ['1 Zwiebel, fein gehackt', [1, undefined, undefined, 'Zwiebel', 'fein gehackt']],
  ['1 Dose Tomaten (400 g)', [1, undefined, 'Dose', 'Tomaten', '400 g']],
  ['1 Dose (400 g) Tomaten', [1, undefined, 'Dose', 'Tomaten', '400 g']],
  ['2 Knoblauchzehen', [2, undefined, 'Zehe', 'Knoblauch', undefined]],
  ['2 Zehen Knoblauch', [2, undefined, 'Zehe', 'Knoblauch', undefined]],
  ['1 Pck. Vanillezucker', [1, undefined, 'Packung', 'Vanillezucker', undefined]],
  ['1 kl. Dose Mais', [1, undefined, 'Dose', 'Mais', 'kl.']],
  ['2 große Eier', [2, undefined, undefined, 'große Eier', undefined]],
  ['eine Prise Zucker', [1, undefined, 'Prise', 'Zucker', undefined]],
  ['Prise Salz', [1, undefined, 'Prise', 'Salz', undefined]],
  ['einen halben Bund Dill', [0.5, undefined, 'Bund', 'Dill', undefined]],
  ['etwas Pfeffer', [undefined, undefined, undefined, 'Pfeffer', 'etwas']],
  ['Chili nach Geschmack', [undefined, undefined, undefined, 'Chili', 'nach Geschmack']],
  ['Mehl 200 g', [200, undefined, 'g', 'Mehl', undefined]],
  ['Mehl: 200 g', [200, undefined, 'g', 'Mehl', undefined]],
  ['Mehl (200 g)', [200, undefined, 'g', 'Mehl', undefined]],
  ['✅ 200g Feta', [200, undefined, 'g', 'Feta', undefined]],
  ['🍅 3 Tomaten', [3, undefined, undefined, 'Tomaten', undefined]],
  ['▪️ 2 EL Sojasauce', [2, undefined, 'EL', 'Sojasauce', undefined]],
  ['- 1 Glas Kichererbsen', [1, undefined, 'Glas', 'Kichererbsen', undefined]],
  ['2 cups flour', [2, undefined, 'cup', 'flour', undefined]],
  ['1 tbsp olive oil', [1, undefined, 'tbsp', 'olive oil', undefined]],
  ['1 Glasnudelpaket', [1, undefined, undefined, 'Glasnudelpaket', undefined]],
  ['3 Lorbeerblätter', [3, undefined, undefined, 'Lorbeerblätter', undefined]],
  ['100 g Mehl Type 405', [100, undefined, 'g', 'Mehl Type 405', undefined]],
  ['Lauch', [undefined, undefined, undefined, 'Lauch', undefined]],
  ['Gemüsebrühe', [undefined, undefined, undefined, 'Gemüsebrühe', undefined]],
  ['4 Eier (Größe M)', [4, undefined, undefined, 'Eier', 'Größe M']],
])('%s', (line, expected) => expect(read(line)).toEqual(expected))

test('Zwischenüberschriften und Gewürzpaare', () => {
  const list = parseIngredients('Zutaten für 4 Portionen:\n200 g Nudeln\n\nFür die Soße\n• 1 Dose Tomaten\n• Salz und Pfeffer\nTopping:\n50 g Parmesan')
  expect(list.map(({ group, name }) => [group, name])).toEqual([
    [undefined, 'Nudeln'], ['Für die Soße', 'Tomaten'], ['Für die Soße', 'Salz'], ['Für die Soße', 'Pfeffer'], ['Topping', 'Parmesan'],
  ])
  expect(list[1].originalText).toBe('• 1 Dose Tomaten')
})

test('Was sich nicht deuten lässt, geht nicht verloren', () => {
  expect(parseIngredient('200 g')).toMatchObject({ name: '200 g' })
  expect(parseIngredient('0 g Salz').amount).toBeUndefined()
})

test('Mengenfeld', () => {
  expect(['200', '1/2', '1,5', '2-3'].map(parseAmount)).toEqual([{ amount: 200 }, { amount: 0.5 }, { amount: 1.5 }, { amount: 2, amountMax: 3 }])
  expect(['', 'viel', '200 g'].map((text) => parseAmount(text).amount)).toEqual([undefined, undefined, undefined])
})
