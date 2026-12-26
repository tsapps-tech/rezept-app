import { expect, test } from 'vitest'
import blsFile from '../../public/bls.json'
import { GROUPS } from './catalog'
import { readBls, type BlsFile } from './matching'
import { newBase, newRecipe } from './store'
import { inGroup, oftenUsed, suggest, toIngredient, unitsFor } from './suggest'
import type { Food } from './types'

const bls = readBls(blsFile as unknown as BlsFile)
const none = new Map<string, Food>()
const own = (name: string, nutrients: Food['nutrients']): Food =>
  ({ ...newBase(), name, per100: 'g', nutrients, portions: [], source: { kind: 'own' }, edited: false, favorite: false })
const first = (text: string) => suggest(text, none, bls)[0]

test('Angeboten wird nur, was Kalorien hat, dazu gekennzeichnete Gewürze', () => {
  for (const choice of [...GROUPS.flatMap((group) => inGroup(group, none, bls)), ...suggest('kokos', none, bls), ...suggest('kräuter', none, bls)]) {
    expect(choice.food ? choice.food.nutrients.kcal : choice.key.length > 0, choice.name).toBeTruthy()
    // Mit der ersten Einheit ergibt sich immer ein Gewicht.
    if (choice.food) expect(toIngredient(choice, 1, undefined, unitsFor(choice)[0]).baseAmount, choice.name).toBeGreaterThan(0)
  }
  expect(GROUPS).toHaveLength(10)
  expect(suggest('Drachenfrucht', none, bls)).toEqual([])
  const foods = new Map([own('Riegel ohne Angabe', {}), own('Riegel', { kcal: { amount: 400, quality: 'stated' } })].map((food) => [food.id, food]))
  expect(suggest('riegel', foods, bls)[0]).toMatchObject({ name: 'Riegel', own: true })
  expect(suggest('riegel ohne', foods, bls)).toEqual([])
})

test('Suche: das Naheliegende steht oben, in der Schreibweise des Nutzers', () => {
  expect(['zwieb', 'karot', 'mehl', 'olivenöl', 'ei', 'nudel'].map((text) => first(text).name)).toEqual(['Zwiebel', 'Karotte', 'Mehl', 'Olivenöl', 'Ei', 'Nudeln'])
})

test('Einheiten und Mehrzahl', () => {
  expect(['zwiebel', 'knoblauch', 'milch', 'olivenöl', 'mehl', 'petersilie', 'salz'].map((text) => unitsFor(first(text))[0]))
    .toEqual(['Stück', 'Zehe', 'ml', 'EL', 'g', 'Bund', 'TL'])
  const name = (text: string, amount: number, unit: string) => toIngredient(first(text), amount, undefined, unit).name
  expect([name('zwiebel', 1, 'Stück'), name('zwiebel', 3, 'Stück'), name('apfel', 2, 'Stück'), name('kartoffel', 500, 'g'), name('lachs', 200, 'g')])
    .toEqual(['Zwiebel', 'Zwiebeln', 'Äpfel', 'Kartoffeln', 'Lachs'])
})

test('Gewürze ohne Nährwerte oder ohne Menge zählen nicht mit', () => {
  expect(first('oregano').food).toBeUndefined()
  expect(toIngredient(first('oregano'), 1, undefined, 'TL')).toMatchObject({ name: 'Oregano', unit: 'TL', ignoreNutrition: true })
  expect(toIngredient(first('pfeffer'), undefined, undefined, 'TL').ignoreNutrition).toBe(true)
  expect(toIngredient(first('pfeffer'), 1, undefined, 'TL').ignoreNutrition).toBeUndefined()
})

test('Oft Verwendetes kommt aus den eigenen Rezepten', () => {
  const [a, b] = [toIngredient(first('zwiebel'), 1, undefined, 'Stück'), toIngredient(first('mehl'), 200, undefined, 'g')]
  const foods = new Map([first('zwiebel').food!, first('mehl').food!].map((food, i) => [i ? b.foodId! : a.foodId!, food]))
  expect(oftenUsed([{ ...newRecipe(), ingredients: [b, a] }, { ...newRecipe(), ingredients: [a] }], foods).map(({ name }) => name)).toEqual(['Zwiebel', 'Mehl'])
})
