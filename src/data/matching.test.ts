import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { catalog, findEntry, pictureFor, plain } from './catalog'
import { parseIngredient } from './ingredients'
import blsFile from '../../public/bls.json'
import { findFood, readBls, searchBls, weigh, withFood, type BlsFile } from './matching'
import { recipePerServing } from './nutrition'
import { newBase, newRecipe } from './store'
import type { Food, Nutrients, Recipe } from './types'

const food = (nutrients: Nutrients, more: Partial<Food> = {}): Food => ({
  ...newBase(), name: 'Test', per100: 'g', nutrients, portions: [], source: { kind: 'bls', externalId: 'X' }, edited: false, favorite: false, ...more,
})
const kcal = (amount: number): Nutrients => ({ kcal: { amount, quality: 'reference' } })
const weight = (line: string, more: Partial<Food> = {}) => {
  const result = weigh(parseIngredient(line), food(kcal(100), more))
  return result && [result.amount, result.estimated]
}

test('Liste der häufigen Zutaten: keine Doppelten, alle Bilder vorhanden', () => {
  const names = catalog.flatMap((entry) => entry.names.map(plain))
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([])
  const pictures = Object.keys(import.meta.glob('/public/zutaten/*.webp', { query: '?url' }))
  for (const { picture } of catalog) if (picture) expect(pictures).toContain(`/public/zutaten/${picture}.webp`)
})

test('Nährwerte nur bei eindeutigem Namen', () => {
  expect(['große Zwiebeln', 'rote Zwiebel', 'frische glatte Petersilie', 'Bio-Zitrone', 'gehackte Tomaten'].map((name) => findEntry(name)?.name))
    .toEqual(['Zwiebel', 'Zwiebel', 'Petersilie', 'Zitrone', 'Dosentomaten'])
  expect(['getrocknete Aprikosen', 'gekochte Kartoffeln', 'Leberwurst', 'Zwiebelkuchen', 'vegane Butter', 'Romatomaten'].map(findEntry)).toEqual(Array(6).fill(undefined))
})

test('Bilder dürfen großzügiger sein, aber nicht falsch', () => {
  expect(['Romatomaten', 'Roma-Tomaten', 'vegane Butter', 'Erdnussbutter', 'Eier', 'Eisbergsalat'].map(pictureFor))
    .toEqual(['tomate', 'tomate', 'butter', 'erdnuss', 'ei', 'salat'])
  expect(['Kakaobutter', 'Reiswein', 'Eintopf', 'Quatsch'].map(pictureFor)).toEqual(Array(4).fill(undefined))
})

test('Gewicht: genau, geschätzt oder unbekannt', () => {
  expect(weight('200 g Fusilli')).toEqual([200, false])
  expect(weight('1,5 kg Kartoffeln')).toEqual([1500, false])
  expect(weight('200 ml Milch')).toEqual([206, false])
  expect(weight('2 EL Olivenöl')).toEqual([27, true])
  expect(weight('1 Zwiebel')).toEqual([80, true])
  expect(weight('2 Knoblauchzehen')).toEqual([6, true])
  expect(weight('200-300 g Möhren')).toEqual([250, true])
  expect(weight('1 Dose Tomaten (400 g)')).toEqual([400, false])
  expect(weight('2 Dosen Mais (à 285 g)')).toEqual([570, false])
  expect(weight('2 Dosen Mais (285 g)')).toEqual([570, true])
  expect(weight('1 Dose Kichererbsen (400 g, Abtropfgewicht 240 g)')).toEqual([240, false])
  expect(weight('200 ml Mehl')).toEqual([133.33, true])
  expect(weight('200 ml Drachenblut')).toBeUndefined()
  expect(weight('1 Drachenei')).toBeUndefined()
  expect(weight('etwas Pfeffer')).toBeUndefined()
  expect(weight('200 ml Hafermilch', { per100: 'ml' })).toEqual([200, false])
})

test('Rezept: Summe je Portion, Lücken und Schätzungen bleiben sichtbar', () => {
  const [pasta, onion, salt] = [
    food({ kcal: { amount: 350, quality: 'reference' } }), food({ kcal: { amount: 30, quality: 'reference' } }),
    food({ kcal: { amount: 0, quality: 'reference' }, salt: { amount: 100, quality: 'reference' } }),
  ]
  const foods = new Map([pasta, onion, salt].map((item) => [item.id, item]))
  const cook = (...ingredients: Recipe['ingredients']) =>
    recipePerServing({ ...newRecipe(), servings: 2, ingredients, nutritionFrom: 'ingredients' }, foods)
  const noodles = withFood(parseIngredient('200 g Fusilli'), pasta)
  expect(cook(noodles).kcal).toEqual({ amount: 350, estimated: false, missing: 0 })
  expect(cook(noodles, withFood(parseIngredient('1 Zwiebel'), onion)).kcal).toEqual({ amount: 362, estimated: true, missing: 0 })
  expect(cook(noodles, parseIngredient('1 Drachenei')).kcal).toEqual({ amount: 350, estimated: false, missing: 1 })
  expect(cook(noodles, { ...parseIngredient('Pfeffer'), ignoreNutrition: true }).kcal?.missing).toBe(0)
  const salted = cook(noodles, withFood(parseIngredient('Salz'), salt))
  expect(salted.kcal).toEqual({ amount: 350, estimated: false, missing: 0 })
  expect(salted.salt?.missing).toBe(2)
  expect(cook().kcal).toEqual({ amount: 0, estimated: false, missing: 1 })
})

test('Bundeslebensmittelschlüssel: jeder Schlüssel stimmt, die Werte sind plausibel', () => {
  const bls = readBls(blsFile as unknown as BlsFile)
  expect(bls.foods.length).toBeGreaterThan(7000)
  for (const { name, bls: code } of catalog) if (code) expect(bls.byCode.has(code), name).toBe(true)
  const kcalOf = (name: string) => findFood(name, new Map(), [], bls)?.nutrients.kcal
  expect(kcalOf('Zwiebeln')).toEqual({ amount: 34, quality: 'reference' })
  expect(kcalOf('Olivenöl')?.amount).toBeCloseTo(899, -1)
  expect(kcalOf('Hackfleisch')?.quality).toBe('estimated')
  expect(kcalOf('Salz')).toEqual({ amount: 0, quality: 'reference' })
  expect(kcalOf('Oregano')).toBeUndefined()
  expect(['zwiebel', 'mehl', 'Käse'].map((text) => searchBls(bls, text)[0].name)).toEqual(['Speisezwiebel roh', 'Weizen Mehl, Type 405', 'Gouda 48 % Fett i. Tr.'])
})

test('Eine frühere Wahl des Nutzers geht vor', () => {
  const own = food(kcal(123), { source: { kind: 'own' } })
  const recipe = { ...newRecipe(), ingredients: [withFood(parseIngredient('200 g Oma Käse'), own)] }
  expect(findFood('oma käse', new Map([[own.id, own]]), [recipe], undefined)).toBe(own)
})
