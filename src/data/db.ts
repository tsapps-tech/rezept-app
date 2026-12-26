import Dexie, { type EntityTable } from 'dexie'
import { migrations, type Migration } from './migrations'
import type * as T from './types'

export type AppDb = Dexie & {
  foods: EntityTable<T.Food, 'id'>
  recipes: EntityTable<T.Recipe, 'id'>
  categories: EntityTable<T.Category, 'id'>
  images: EntityTable<T.Image, 'id'>
  diary: EntityTable<T.DiaryEntry, 'id'>
  weights: EntityTable<T.Weight, 'id'>
  goals: EntityTable<T.Goal, 'id'>
  plan: EntityTable<T.PlanEntry, 'id'>
  shopping: EntityTable<T.ShoppingItem, 'id'>
  settings: EntityTable<T.Setting, 'id'>
  device: EntityTable<T.DeviceState, 'key'>
}

/** Nur Felder, nach denen gesucht oder sortiert wird. Alle anderen Felder speichert Dexie ohnehin. */
const schemaV1 = {
  foods: 'id, barcode, [source.kind+source.externalId]',
  recipes: 'id, *categoryIds',
  categories: 'id',
  images: 'id',
  diary: 'id, day, foodId, recipeId, planEntryId',
  weights: 'id, day',
  goals: 'id, validFrom',
  plan: 'id, day',
  shopping: 'id',
  settings: 'id',
  device: 'key',
}

export const DB_NAME = 'rezept-app'

export function createDb(name = DB_NAME, steps: Migration[] = migrations): AppDb {
  const db = new Dexie(name) as AppDb
  db.version(1).stores(schemaV1)
  for (const step of steps) {
    db.version(step.to).stores(step.stores ?? {}).upgrade(async (tx) => {
      for (const [table, change] of Object.entries(step.records)) {
        await tx.table(table).toCollection().modify((record, ref) => {
          ref.value = change(record)
        })
      }
    })
  }
  return db
}
