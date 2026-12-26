import { mergeName } from './groceries'
import type { Food, Id, PlanEntry, Recipe, ShoppingItem } from './types'

export interface Need { mergeKey: string; name: string; foodId?: Id; amount?: number; unit?: string; planEntryIds: Id[] }

interface Part { name: string; foodId?: Id; amount?: number; unit?: string; planEntryId: Id }

/** Nur Umrechnungen, die immer stimmen. „Stück“ ist dasselbe wie keine Einheit. */
function normalUnit(amount: number | undefined, unit: string | undefined): Pick<Part, 'amount' | 'unit'> {
  if (amount === undefined) return {}
  switch (unit) {
    case 'kg': return { amount: amount * 1000, unit: 'g' }
    case 'l': return { amount: amount * 1000, unit: 'ml' }
    case 'dl': return { amount: amount * 100, unit: 'ml' }
    case 'cl': return { amount: amount * 10, unit: 'ml' }
    case 'Stück': return { amount }
    default: return { amount, unit }
  }
}

const isTapWater = (name: string) => /(^|\s)(leitungs|koch|nudel)?wasser$/i.test(name.trim())

/** Führt Zutaten zusammen. Addiert wird nur bei gleicher Einheit, sonst entstehen mehrere Zeilen. */
export function collectNeeds(plan: PlanEntry[], recipes: Map<Id, Recipe>, foods: Map<Id, Food>): Need[] {
  const parts: Part[] = []
  for (const entry of plan) {
    const recipe = entry.recipeId ? recipes.get(entry.recipeId) : undefined
    const food = entry.foodId ? foods.get(entry.foodId) : undefined
    if (food) parts.push({ name: food.name, foodId: food.id, amount: entry.amount, unit: food.per100, planEntryId: entry.id })
    if (!recipe) continue
    for (const { name, foodId, amount, amountMax, unit } of recipe.ingredients) {
      if (!name.trim() || isTapWater(name)) continue
      const most = amountMax ?? amount
      parts.push({
        name, foodId, planEntryId: entry.id,
        ...normalUnit(most === undefined ? undefined : (most * entry.amount) / recipe.servings, unit),
      })
    }
  }
  const needs = new Map<string, Need>()
  for (const { planEntryId, ...part } of parts) {
    const name = mergeName(part.name)
    const mergeKey = [name.toLocaleLowerCase('de'), part.unit ?? '', part.amount === undefined ? 'ohne' : ''].join('|')
    const need = needs.get(mergeKey) ?? { ...part, name, mergeKey, amount: part.amount === undefined ? undefined : 0, planEntryIds: [] }
    if (part.amount !== undefined) need.amount = need.amount! + part.amount
    if (!need.planEntryIds.includes(planEntryId)) need.planEntryIds.push(planEntryId)
    needs.set(mergeKey, need)
  }
  return [...needs.values()]
}

const isCovered = (item: Pick<ShoppingItem, 'amount' | 'checkedAmount'>) => (item.amount ?? 0) <= (item.checkedAmount ?? 0) + 0.001

/**
 * Gleicht die Zeilen aus dem Plan mit dem heutigen Bedarf ab und gibt nur Geändertes zurück.
 * Haken bleiben. Wird mehr gebraucht als abgehakt, ist die Zeile wieder offen und zeigt den Rest.
 * used: Bedarf der Mahlzeiten, die seit dem letzten Abgleich gegessen wurden oder vorbei sind.
 * Diese Menge ist nicht mehr im Haus und zählt nicht länger als vorhanden.
 */
export function syncItems(
  existing: ShoppingItem[], needs: Need[], used: Need[], now: string,
): ShoppingItem[] {
  const old = new Map(existing.filter((item) => item.origin === 'plan' && !item.deletedAt).map((item) => [item.mergeKey, item]))
  const gone = new Map(used.map((need) => [need.mergeKey, need.amount ?? 0]))
  const changed: ShoppingItem[] = []
  for (const need of needs) {
    const before = old.get(need.mergeKey)
    old.delete(need.mergeKey)
    const stock = before?.checkedAmount === undefined ? undefined : Math.max(0, before.checkedAmount - (gone.get(need.mergeKey) ?? 0))
    const item: ShoppingItem = {
      ...need, id: before?.id ?? crypto.randomUUID(), createdAt: before?.createdAt ?? now, updatedAt: now,
      origin: 'plan', checkedAmount: stock || undefined, checked: false,
    }
    // Ohne Menge lässt sich kein Rest berechnen, der Haken bleibt einfach stehen.
    item.checked = need.amount === undefined ? !!before?.checked : !!stock && isCovered(item)
    const same = before && before.name === item.name && before.amount === item.amount && before.checked === item.checked
      && before.checkedAmount === item.checkedAmount && before.planEntryIds.join() === item.planEntryIds.join()
    if (!same) changed.push(item)
  }
  for (const item of old.values()) changed.push({ ...item, updatedAt: now, deletedAt: now })
  return changed
}

/** Was noch zu kaufen ist. */
export const restOf = (item: ShoppingItem) =>
  (item.amount === undefined || item.checked ? item.amount : item.amount - (item.checkedAmount ?? 0))
export const toggled = (item: ShoppingItem): ShoppingItem => (item.checked
  ? { ...item, checked: false, checkedAmount: undefined }
  : { ...item, checked: true, checkedAmount: item.amount })
