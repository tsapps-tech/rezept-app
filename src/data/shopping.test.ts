import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { aisleOf, allPages, mergeName, offersUrl } from './groceries'
import { parseIngredients } from './ingredients'
import * as store from './store'
import type { Ingredient, Recipe } from './types'

const { db } = store
const today = '2026-12-26'
const part = (name: string, amount?: number, unit?: string): Ingredient => ({ id: crypto.randomUUID(), name, amount, unit })
const cook = async (ingredients: Ingredient[], servings = 2): Promise<Recipe> => {
  const recipe: Recipe = { ...store.newRecipe(), title: 'Gericht', servings, ingredients }
  await store.save(['recipes', recipe])
  return recipe
}
const plan = async (recipe: Recipe, day = today, amount = 2) => {
  await store.addToPlan({ day, meal: 'dinner', recipeId: recipe.id, amount })
  return (await db.plan.toArray()).filter((entry) => entry.day === day && !entry.deletedAt).at(-1)!
}
const list = async (day = today) => { await store.syncShopping(day); return store.shoppingItems() }
const row = async (name: string, day = today) => (await list(day)).find((item) => item.name === name)

beforeEach(async () => { for (const table of db.tables) await table.clear() })

test('Zutaten mehrerer Gerichte werden zusammengerechnet, Leitungswasser nicht', async () => {
  await plan(await cook([part('Zwiebel', 1), part('Mehl', 500, 'g'), part('Salz'), part('heißes Wasser', 1, 'l')]))
  await plan(await cook([part('Zwiebeln', 2, 'Stück'), part('Mehl', 1, 'kg'), part('Mehl', 2, 'EL')]), '2026-12-28', 4)
  const items = await list()
  expect(items.map((item) => [item.name, item.amount, item.unit]).sort()).toEqual([
    ['Mehl', 2500, 'g'], ['Mehl', 4, 'EL'], ['Salz', undefined, undefined], ['Zwiebeln', 5, undefined],
  ].sort())
})

test('Haken bleiben, bei Mehrbedarf fehlt nur der Rest', async () => {
  const pasta = await cook([part('Fusilli', 200, 'g')])
  await plan(pasta)
  await store.toggleItem((await row('Fusilli'))!)
  expect((await row('Fusilli'))!.checked).toBe(true)
  await plan(pasta, '2026-12-27', 1)
  expect(await row('Fusilli')).toMatchObject({ checked: false, amount: 300, checkedAmount: 200 })
})

test('Gegessenes zählt nicht mehr als vorhanden', async () => {
  const pasta = await cook([part('Fusilli', 200, 'g')])
  const first = await plan(pasta)
  await plan(pasta, '2026-12-27')
  await store.toggleItem((await row('Fusilli'))!)
  await store.logRecipe(pasta, 2, { day: today, meal: 'dinner', planEntryId: first.id })
  expect(await row('Fusilli')).toMatchObject({ checked: true, amount: 200, checkedAmount: 200 })
  await plan(pasta, '2026-12-29')
  expect(await row('Fusilli')).toMatchObject({ checked: false, amount: 400, checkedAmount: 200 })
  // Am nächsten Tag ist auch das zweite Gericht vorbei.
  expect(await row('Fusilli', '2026-12-28')).toMatchObject({ checked: false, amount: 200, checkedAmount: undefined })
})

test('Aus dem Plan Gelöschtes bleibt im Vorrat, eigene Einträge bleiben stehen', async () => {
  const pasta = await cook([part('Fusilli', 200, 'g')])
  await plan(pasta)
  const second = await plan(pasta, '2026-12-27')
  await store.addShoppingItem('Müllbeutel')
  await store.toggleItem((await row('Fusilli'))!)
  await store.remove(['plan', second])
  expect(await row('Fusilli')).toMatchObject({ checked: true, amount: 200, checkedAmount: 400 })
  expect(await row('Müllbeutel')).toBeDefined()
  for (const entry of await db.plan.toArray()) await store.remove(['plan', entry])
  expect((await list()).map((item) => item.name)).toEqual(['Müllbeutel'])
})

test('Ein unveränderter Plan schreibt nichts und meldet keine ungesicherte Änderung', async () => {
  await plan(await cook([part('Mehl', 100, 'g'), part('Salz')]))
  await list()
  await store.markBackedUp('2026-12-26T12:00:00Z')
  const before = await db.shopping.toArray()
  await list()
  expect(await db.shopping.toArray()).toEqual(before)
  expect((await store.backupState()).unsavedSince).toBeUndefined()
})

test('Eigene Einträge mit Menge, und Zutaten so, wie der Zeilenleser sie liefert', async () => {
  await store.addShoppingItem('2 Packungen Milch')
  await store.addShoppingItem('Klopapier (3-lagig)')
  await plan(await cook(parseIngredients('1 kg Mehl\n2-3 Knoblauchzehen\nSalz und Pfeffer')))
  expect((await list()).map((item) => [item.name, item.amount, item.unit])).toEqual(expect.arrayContaining([
    ['Milch', 2, 'Packung'], ['Klopapier, 3-lagig', undefined, undefined],
    ['Mehl', 1000, 'g'], ['Knoblauch', 3, 'Zehe'], ['Salz', undefined, undefined], ['Pfeffer', undefined, undefined],
  ]))
})

test('Angebotsseiten: bekannte Namen ja, Unbekanntes und Zusammengesetztes nein', () => {
  expect(offersUrl('Möhren')).toBe('https://www.kaufda.de/Angebote/Moehren')
  expect(offersUrl('frischer Blattspinat')).toMatch(/Blattspinat$/)
  expect(offersUrl('rote Zwiebel')).toMatch(/rote-Zwiebeln$/)
  expect(offersUrl('Butter (weich)')).toMatch(/Butter$/)
  expect(offersUrl('Kokosmilch')).toMatch(/Kokosmilch$/)
  expect(offersUrl('Müllbeutel')).toBeUndefined()
  expect(offersUrl('Butterkekse')).toBeUndefined()
  expect(offersUrl('Petersilie')).toBeUndefined()
  expect(aisleOf('Petersilie')).toBe('Gemüse und Obst')
  expect(aisleOf('Eier')).toBe('Kühlregal, Fleisch und Fisch')
  expect(mergeName('Ei')).toBe('Eier')
  expect(mergeName('rote Zwiebel')).not.toBe(mergeName('Zwiebel'))
  expect(allPages().every((page) => /^[A-Za-z-]+$/.test(page))).toBe(true)
})
