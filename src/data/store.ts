import { createDb } from './db'
import { addDays } from './days'
import { recipeSnapshot, toSums } from './nutrition'
import { parseIngredient } from './ingredients'
import { collectNeeds, syncItems, toggled } from './shopping'
import type {
  Base, Day, DiaryEntry, Food, Goal, Id, Image, Meal, Nutrients, PlanEntry, Recipe, ShoppingItem, Weight,
} from './types'

/** Alle Lese- und Schreibzugriffe der App. Ansichten greifen nie direkt auf die Datenbank zu. */
export const db = createDb()

interface Records {
  foods: Food
  recipes: Recipe
  images: Image
  diary: DiaryEntry
  weights: Weight
  goals: Goal
  plan: PlanEntry
  shopping: ShoppingItem
}
export type Change = { [K in keyof Records]: [K, Records[K]] }[keyof Records]

/** Zeitpunkt der ersten Änderung, die in keiner Sicherung steckt. */
const UNSAVED_SINCE = 'ungesichertSeit'
const LAST_BACKUP = 'letzteSicherung'

const now = () => new Date().toISOString()
export const newBase = (): Base => ({ id: crypto.randomUUID(), createdAt: now(), updatedAt: now() })
const alive = (record: Base) => !record.deletedAt

/** Speichert alles oder nichts. */
export async function save(...changes: Change[]): Promise<void> {
  const tables = [...new Set(changes.map(([name]) => name))].map((name) => db.table(name))
  await db.transaction('rw', [...tables, db.device], async () => {
    for (const [name, record] of changes) await db.table(name).put({ ...record, updatedAt: now() })
    if (!(await db.device.get(UNSAVED_SINCE))) await db.device.put({ key: UNSAVED_SINCE, value: now() })
  })
}

/** Löscht mit Vermerk und gibt die Funktion fürs Rückgängigmachen zurück. */
export async function remove(...changes: Change[]): Promise<() => Promise<void>> {
  const deletedAt = now()
  await save(...changes.map(([name, record]) => [name, { ...record, deletedAt }] as Change))
  return () => save(...changes)
}

// ---------- Rezepte ----------

export const allRecipes = async () =>
  (await db.recipes.filter(alive).toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt))

export const allFoods = async () =>
  new Map((await db.foods.filter(alive).toArray()).map((food): [Id, Food] => [food.id, food]))

export const newRecipe = (): Recipe => ({
  ...newBase(), title: '', status: 'ready', servings: 2, ingredients: [], steps: [], categoryIds: [],
  favorite: false, source: { kind: 'manual' }, nutritionFrom: 'source',
})

/**
 * Leert Fotos, auf die kein Rezept mehr verweist. Läuft nur beim Start,
 * damit sich das Löschen eines Rezepts vorher noch rückgängig machen lässt.
 */
export async function clearUnusedImages(): Promise<void> {
  await db.transaction('rw', db.recipes, db.images, async () => {
    const used = new Set((await db.recipes.filter(alive).toArray())
      .flatMap((recipe) => [recipe.imageId, ...(recipe.source.imageIds ?? [])]))
    await db.images.filter((image) => alive(image) && !used.has(image.id)).modify((image) => {
      image.data = new ArrayBuffer(0)
      image.deletedAt = image.updatedAt = now()
    })
  })
}

// ---------- Tagebuch ----------

const byOrder = (a: DiaryEntry | PlanEntry, b: DiaryEntry | PlanEntry) =>
  a.order - b.order || a.createdAt.localeCompare(b.createdAt)

export const diaryBetween = async (from: Day, to: Day) =>
  (await db.diary.where('day').between(from, to, true, true).filter(alive).toArray()).sort(byOrder)

async function addToDiary(entry: Omit<DiaryEntry, keyof Base | 'order'>): Promise<() => Promise<unknown>> {
  const order = (await db.diary.where('day').equals(entry.day).toArray())
    .reduce((highest, other) => Math.max(highest, other.order), -1) + 1
  const record: DiaryEntry = { ...newBase(), ...entry, order }
  await save(['diary', record])
  return () => remove(['diary', record])
}

interface Target { day: Day; meal: Meal; planEntryId?: Id }

export async function logRecipe(recipe: Recipe, amount: number, target: Target) {
  // Stand das Rezept an diesem Tag im Plan, gilt es dort als gegessen, egal von wo es eingetragen wird.
  const planEntryId = target.planEntryId
    ?? (await openPlan(target.day)).find((entry) => entry.recipeId === recipe.id)?.id
  return addToDiary({
    ...target, planEntryId, kind: 'recipe', recipeId: recipe.id, amount,
    snapshot: recipeSnapshot(recipe, await allFoods(), now()),
  })
}

export const quickSnapshot = (name: string, nutrients: Nutrients): DiaryEntry['snapshot'] => ({
  name, source: { kind: 'own' }, per: { amount: 1, unit: 'serving' }, nutrients: toSums(nutrients), takenAt: now(),
})

export const logQuick = (name: string, nutrients: Nutrients, target: Target) =>
  addToDiary({ ...target, kind: 'quick', amount: 1, snapshot: quickSnapshot(name, nutrients) })

/** Trägt etwas noch einmal ein. Ein Rezept bekommt dabei seine heutigen Werte. */
export async function logAgain(entry: DiaryEntry, target: Target) {
  const recipe = entry.recipeId ? await db.recipes.get(entry.recipeId) : undefined
  if (recipe && alive(recipe)) return logRecipe(recipe, entry.amount, target)
  const { kind, foodId, amount, entered, snapshot } = entry
  return addToDiary({ ...target, kind, foodId, amount, entered, snapshot })
}

/** Zuletzt Gegessenes ohne Wiederholungen, das Neueste zuerst. */
export async function recentEntries(today: Day): Promise<DiaryEntry[]> {
  const entries = await diaryBetween(addDays(today, -60), addDays(today, 1))
  const found = new Map<string, DiaryEntry>()
  for (const entry of entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    const key = entry.recipeId ?? entry.foodId ?? entry.snapshot.name.toLocaleLowerCase('de')
    if (!found.has(key)) found.set(key, entry)
  }
  return [...found.values()].slice(0, 30)
}

// ---------- Plan ----------

export const planBetween = async (from: Day, to: Day) =>
  (await db.plan.where('day').between(from, to, true, true).filter(alive).toArray()).sort(byOrder)

/** Was für einen Tag geplant, aber noch nicht gegessen ist. */
export async function openPlan(day: Day): Promise<PlanEntry[]> {
  const eaten = new Set((await diaryBetween(day, day)).map((entry) => entry.planEntryId))
  return (await planBetween(day, day)).filter((entry) => !eaten.has(entry.id))
}

export async function addToPlan(entry: Pick<PlanEntry, 'day' | 'meal' | 'recipeId' | 'text' | 'amount'>) {
  const record: PlanEntry = { ...newBase(), ...entry, order: (await planBetween(entry.day, entry.day)).length }
  await save(['plan', record])
  return () => remove(['plan', record])
}

// ---------- Einkaufsliste ----------

export const shoppingItems = async () =>
  (await db.shopping.filter(alive).toArray()).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.name.localeCompare(b.name, 'de'))

/** Für heute und die nächsten sechs Tage geplant und noch nicht gegessen. */
export async function plannedMeals(today: Day): Promise<PlanEntry[]> {
  const eaten = new Set((await diaryBetween(addDays(today, -7), addDays(today, 7))).map((entry) => entry.planEntryId))
  return (await planBetween(today, addDays(today, 6))).filter((entry) => !eaten.has(entry.id))
}

/**
 * Bringt die Einkaufsliste auf den Stand des Plans. Zählt nicht als ungesicherte Änderung,
 * weil sich die Zeilen jederzeit neu berechnen lassen.
 */
export async function syncShopping(today: Day): Promise<void> {
  await db.transaction('rw', [db.shopping, db.plan, db.diary, db.recipes, db.foods], async () => {
    const [planned, existing, foods] = await Promise.all([plannedMeals(today), shoppingItems(), allFoods()])
    const recipes = new Map((await db.recipes.filter(alive).toArray()).map((recipe): [Id, Recipe] => [recipe.id, recipe]))
    const current = new Set(planned.map((entry) => entry.id))
    const goneIds = [...new Set(existing.flatMap((item) => item.planEntryIds))].filter((id) => !current.has(id))
    // Aus dem Plan Gelöschtes wurde nicht gegessen, sein Einkauf ist also noch da. Verschobenes ebenso.
    const used = (await db.plan.bulkGet(goneIds))
      .filter((entry): entry is PlanEntry => !!entry && alive(entry) && entry.day <= addDays(today, 6))
    await db.shopping.bulkPut(syncItems(existing, collectNeeds(planned, recipes, foods), collectNeeds(used, recipes, foods), now()))
  })
}

export const toggleItem = (item: ShoppingItem) => save(['shopping', toggled(item)])

/** Versteht auch „2 Packungen Milch“. */
export async function addShoppingItem(text: string) {
  const base = newBase()
  const { name, amount, amountMax, unit, note } = parseIngredient(text)
  await save(['shopping', {
    ...base, name: note ? `${name}, ${note}` : name, amount: amountMax ?? amount, unit, origin: 'manual', mergeKey: `eigen|${base.id}`, planEntryIds: [], checked: false,
  }])
}

// ---------- Gewicht und Ziele ----------

export const allWeights = async () => (await db.weights.orderBy('day').toArray()).filter(alive)

/** Pro Tag gibt es einen Wert, eine neue Eingabe ersetzt ihn. */
export async function saveWeight(day: Day, kg: number) {
  const old = (await db.weights.where('day').equals(day).toArray()).find(alive)
  const record: Weight = { ...(old ?? newBase()), day, kg }
  await save(['weights', record])
  return () => (old ? save(['weights', old]) : remove(['weights', record]))
}

export const goalFor = async (day: Day): Promise<Goal | undefined> =>
  (await db.goals.where('validFrom').belowOrEqual(day).toArray()).filter(alive).at(-1)

/** Gilt ab heute. Frühere Tage behalten ihr damaliges Ziel. */
export async function saveGoal(today: Day, values: Pick<Goal, 'nutrients' | 'weightKg'>) {
  const old = await goalFor(today)
  const base = old?.validFrom === today ? old : newBase()
  await save(['goals', { id: base.id, createdAt: base.createdAt, updatedAt: base.updatedAt, validFrom: today, ...values }])
}

// ---------- Sicherung ----------

export interface BackupState { last?: string; unsavedSince?: string }

export async function backupState(): Promise<BackupState> {
  const [last, unsaved] = await db.device.bulkGet([LAST_BACKUP, UNSAVED_SINCE])
  return { last: last?.value as string | undefined, unsavedSince: unsaved?.value as string | undefined }
}

/** Erst aufrufen, wenn die Datei wirklich gespeichert oder eingespielt ist. */
export async function markBackedUp(createdAt: string): Promise<void> {
  await db.transaction('rw', db.device, async () => {
    await db.device.put({ key: LAST_BACKUP, value: createdAt })
    await db.device.delete(UNSAVED_SINCE)
  })
}
