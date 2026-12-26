import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { strToU8, unzipSync, zipSync } from 'fflate'
import { createBackup, readBackup, restoreBackup } from './backup'
import { addDays, isDay, toDay, weekOf } from './days'
import { add, eaten } from './nutrition'
import * as store from './store'
import type { Recipe } from './types'

const { db } = store
const day = '2026-12-26'
const kcal = (amount: number) => ({ kcal: { amount, quality: 'stated' as const } })
const recipe = (more: Partial<Recipe> = {}): Recipe =>
  ({ ...store.newRecipe(), title: 'Suppe', statedPerServing: kcal(400), ...more })
const image = () => ({ ...store.newBase(), data: new Uint8Array([1, 2, 3]).buffer, mime: 'image/jpeg', width: 1, height: 1 })
const total = async (d = day) => add((await store.diaryBetween(d, d)).map(eaten))

beforeEach(async () => { for (const table of db.tables) await table.clear() })

test('Kalendertage: Sommerzeit, Jahreswechsel und Wochenbeginn', () => {
  expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(weekOf('2026-12-27')[0]).toBe('2026-12-21')
  expect(weekOf('2026-12-21')[0]).toBe('2026-12-21')
  expect(toDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  expect(isDay('2026-02-30')).toBe(false)
})

test('Ein geändertes oder gelöschtes Rezept verändert alte Tage nicht', async () => {
  const soup = recipe()
  await store.save(['recipes', soup])
  await store.logRecipe(soup, 1.5, { day, meal: 'lunch' })
  await store.save(['recipes', { ...soup, statedPerServing: kcal(999) }])
  await store.remove(['recipes', soup])
  expect((await total()).kcal).toEqual({ amount: 600, estimated: false, missing: 0 })
})

test('Fehlende Werte zählen als fehlend, nicht als 0', async () => {
  await store.logQuick('Apfel', kcal(60), { day, meal: 'snack' })
  await store.logQuick('Kuchen bei Oma', {}, { day, meal: 'snack' })
  const sums = await total()
  expect(sums.kcal).toMatchObject({ amount: 60, missing: 1 })
  expect(sums.protein).toMatchObject({ amount: 0, missing: 2 })
})

test('Eintragen und Löschen lassen sich rückgängig machen', async () => {
  const undo = await store.logQuick('Apfel', kcal(60), { day, meal: 'snack' })
  const [entry] = await store.diaryBetween(day, day)
  const restore = await store.remove(['diary', entry])
  expect(await store.diaryBetween(day, day)).toEqual([])
  await restore()
  expect(await store.diaryBetween(day, day)).toHaveLength(1)
  await undo()
  expect(await store.diaryBetween(day, day)).toEqual([])
})

test('Geplantes gilt nach dem Eintragen als gegessen, nach dem Rückgängigmachen wieder als offen', async () => {
  const soup = recipe()
  await store.save(['recipes', soup])
  await store.addToPlan({ day, meal: 'dinner', recipeId: soup.id, amount: 1 })
  const undo = await store.logRecipe(soup, 1, { day, meal: 'dinner' })
  expect(await store.openPlan(day)).toEqual([])
  await undo()
  expect(await store.openPlan(day)).toHaveLength(1)
})

test('Noch einmal eintragen nimmt die heutigen Werte des Rezepts', async () => {
  const soup = recipe()
  await store.save(['recipes', soup])
  await store.logRecipe(soup, 2, { day, meal: 'lunch' })
  await store.save(['recipes', { ...soup, statedPerServing: kcal(500) }])
  const [entry] = await store.recentEntries(day)
  await store.logAgain(entry, { day: addDays(day, 1), meal: 'lunch' })
  expect((await total(addDays(day, 1))).kcal?.amount).toBe(1000)
  expect(await store.recentEntries(addDays(day, 1))).toHaveLength(1)
})

test('Ein Gewicht pro Tag, Rückgängig stellt den alten Wert her', async () => {
  await store.saveWeight(day, 78.4)
  const undo = await store.saveWeight(day, 78)
  expect((await store.allWeights()).map((w) => w.kg)).toEqual([78])
  await undo()
  expect((await store.allWeights()).map((w) => w.kg)).toEqual([78.4])
})

test('Ein neues Ziel gilt ab heute, frühere Tage behalten ihres', async () => {
  await store.saveGoal('2026-12-01', { nutrients: { kcal: 2200 } })
  await store.saveGoal(day, { nutrients: { kcal: 2000 }, weightKg: 75 })
  await store.saveGoal(day, { nutrients: { kcal: 1900 } })
  expect((await store.goalFor('2026-12-10'))?.nutrients.kcal).toBe(2200)
  expect(await store.goalFor(day)).toMatchObject({ nutrients: { kcal: 1900 } })
  expect((await store.goalFor(day))?.weightKg).toBeUndefined()
  expect(await store.goalFor('2026-11-30')).toBeUndefined()
  expect(await db.goals.count()).toBe(2)
})

test('Sicherung: vollständig zurückspielen, Fotos bleiben gleich', async () => {
  const photo = image()
  const soup = recipe({ imageId: photo.id })
  await store.save(['images', photo], ['recipes', soup])
  await store.logRecipe(soup, 1, { day, meal: 'lunch' })
  const before = await total()
  const file = await createBackup(db)
  for (const table of db.tables) await table.clear()
  await store.logQuick('Danach eingetragen', kcal(1), { day, meal: 'snack' })
  await restoreBackup(db, readBackup(file))
  expect(await total()).toEqual(before)
  expect([...new Uint8Array((await db.images.get(photo.id))!.data)]).toEqual([1, 2, 3])
})

test('Sicherung: Beschädigtes, Fremdes und Neueres wird abgelehnt', async () => {
  await store.saveWeight(day, 78)
  const file = await createBackup(db)
  expect(() => readBackup(file.slice(0, file.length / 2))).toThrow('beschädigt')
  expect(() => readBackup(zipSync({ 'daten.json': strToU8('{}') }))).toThrow('keine Sicherung')
  const content = JSON.parse(new TextDecoder().decode(unzipSync(file)['daten.json']))
  const newer = zipSync({ 'daten.json': strToU8(JSON.stringify({ ...content, version: 99 })) })
  expect(() => readBackup(newer)).toThrow('neueren')
})

test('Erinnerung: erste ungesicherte Änderung zählt, eine Sicherung setzt sie zurück', async () => {
  expect(await store.backupState()).toEqual({})
  await store.saveWeight(day, 78)
  const { unsavedSince } = await store.backupState()
  await store.saveWeight(day, 77)
  expect((await store.backupState()).unsavedSince).toBe(unsavedSince)
  await store.markBackedUp('2026-12-26T12:00:00.000Z')
  expect(await store.backupState()).toEqual({ last: '2026-12-26T12:00:00.000Z', unsavedSince: undefined })
})

test('Nur Fotos ohne Rezept werden geleert', async () => {
  const [used, unused] = [image(), image()]
  await store.save(['images', used], ['images', unused], ['recipes', recipe({ imageId: used.id })])
  await store.clearUnusedImages()
  expect((await db.images.get(used.id))!.data.byteLength).toBe(3)
  expect(await db.images.get(unused.id)).toMatchObject({ deletedAt: expect.any(String) })
  expect((await db.images.get(unused.id))!.data.byteLength).toBe(0)
})
