import { catalog, findEntry, plain, type CatalogEntry } from './catalog'
import { foodFromBls, searchBls, weigh, withFood, type Bls } from './matching'
import type { Food, Id, Ingredient, Recipe } from './types'

/**
 * Auswahl beim Hinzufügen einer Zutat. Angeboten wird nur, wofür Kalorien hinterlegt sind.
 * Einzige Ausnahme sind Gewürze ohne eigene Nährwerte: Sie zählen nicht mit und sind so gekennzeichnet.
 */
export interface Suggestion {
  key: string
  name: string
  /** Fehlt nur bei Gewürzen ohne Nährwerte. Neue Lebensmittel werden erst beim Speichern des Rezepts abgelegt. */
  food?: Food
  own?: boolean
}

const hasKcal = (food: Food) => food.nutrients.kcal !== undefined
const fromBls = (code: string, foods: Map<Id, Food>, bls: Bls): Food | undefined => {
  const saved = [...foods.values()].find((food) => food.source.kind === 'bls' && food.source.externalId === code)
  const item = bls.byCode.get(code)
  return saved ?? (item && foodFromBls(item, bls.version))
}

function fromEntry(entry: CatalogEntry, name: string, foods: Map<Id, Food>, bls: Bls | undefined): Suggestion | undefined {
  if (!entry.bls) return entry.seasoning ? { key: entry.name, name } : undefined
  const food = bls && fromBls(entry.bls, foods, bls)
  return food && hasKcal(food) ? { key: entry.name, name, food } : undefined
}

/** Eine Gruppe zum Durchblättern, alphabetisch. */
export const inGroup = (group: string, foods: Map<Id, Food>, bls: Bls | undefined): Suggestion[] =>
  catalog.filter((entry) => entry.group === group).sort((a, b) => a.name.localeCompare(b.name, 'de'))
    .flatMap((entry) => fromEntry(entry, entry.name, foods, bls) ?? [])



/** Was der Nutzer in seinen Rezepten am häufigsten verwendet. */
export function oftenUsed(recipes: Recipe[], foods: Map<Id, Food>, limit = 12): Suggestion[] {
  const found = new Map<string, { suggestion: Suggestion; count: number }>()
  for (const ingredient of recipes.flatMap((recipe) => recipe.ingredients)) {
    const food = foods.get(ingredient.foodId ?? '')
    if (!food || !hasKcal(food)) continue
    const known = found.get(food.id)
    if (known) known.count++
    else found.set(food.id, { count: 1, suggestion: { key: `oft-${food.id}`, name: ingredient.name, food, own: food.source.kind === 'own' } })
  }
  return [...found.values()].sort((a, b) => b.count - a.count).slice(0, limit).map(({ suggestion }) => suggestion)
}

/** Treffer beim Tippen: eigene Lebensmittel und häufige Zutaten zuerst, danach die ganze Tabelle. */
export function suggest(text: string, foods: Map<Id, Food>, bls: Bls | undefined, limit = 40): Suggestion[] {
  const words = plain(text).split(' ').filter(Boolean)
  if (!words.length) return []
  const wanted = words.join(' ')
  const fits = (name: string) => words.every((word) => plain(name).includes(word))
  /** 0 genau, 1 am Anfang, 2 am Wortanfang, 3 mittendrin */
  const rank = (name: string) => {
    const other = plain(name)
    return other === wanted ? 0 : other.startsWith(wanted) ? 1 : ` ${other}`.includes(` ${words[0]}`) ? 2 : 3
  }
  const own = [...foods.values()].filter((food) => food.source.kind === 'own' && hasKcal(food) && fits(food.name))
    .map((food): Suggestion => ({ key: food.id, name: food.name, food, own: true }))
  const common = catalog.flatMap((entry) => {
    const name = entry.names.filter(fits).sort((a, b) => rank(a) - rank(b))[0]
    return name ? fromEntry(entry, name, foods, bls) ?? [] : []
  })
  const first = [...own, ...common].sort((a, b) => rank(a.name) - rank(b.name) || a.name.length - b.name.length)
  const codes = new Set(common.map(({ food }) => food?.source.externalId))
  const rest = bls ? searchBls(bls, text, limit * 2).filter((item) => item.nutrients.kcal && !codes.has(item.code))
    .map((item): Suggestion => ({ key: item.code, name: item.name, food: fromBls(item.code, foods, bls) })) : []
  return [...first, ...rest].slice(0, limit)
}

/** Einheiten, für die sich bei dieser Zutat ein Gewicht ergibt, die üblichste zuerst. „“ heißt Stück. */
export function unitsFor({ name, food }: Suggestion): string[] {
  const candidates = ['Stück', 'g', 'ml', 'EL', 'TL', 'Prise', 'Msp.', 'Zehe', 'Knolle', 'Bund', 'Handvoll', 'Blatt', 'Zweig', 'Stängel', 'Stange', 'Kopf', 'Scheibe',
    'Tasse', 'Dose', 'Glas', 'Packung', 'Becher', 'Kugel', 'Beutel', 'Würfel', 'Rolle', 'Flasche', 'Schuss', 'Spritzer', 'kg', 'l']
  if (!food) return ['TL', 'EL', 'Prise', 'Msp.', 'Stück', 'Blatt', 'Zweig', 'Bund', 'g']
  const entry = findEntry(name)
  const liquid = food.per100 === 'ml' || food.density !== undefined || entry?.density !== undefined
  const usable = candidates.filter((unit) => (liquid || !['ml', 'l'].includes(unit)) && weigh({ id: '', name, amount: 1, unit }, food))
  // Flüssiges misst man in ml, nicht in g. Knoblauch zählt in Zehen.
  const main = entry?.group.startsWith('Öl') && usable.includes('EL') ? 'EL' : entry?.seasoning && usable.includes('Bund') ? 'Bund'
    : entry?.seasoning && usable.includes('TL') ? 'TL' : usable.includes('Zehe') ? 'Zehe' : usable.includes('Stück') ? 'Stück' : usable.includes('ml') ? 'ml' : 'g'
  return [main, ...usable.filter((unit) => unit !== main)]
}

/** „3 Zwiebeln“ statt „3 Zwiebel“, sofern die Mehrzahl in der Liste steht. */
function nameFor(name: string, amount: number | undefined, unit: string | undefined): string {
  const names = catalog.find((entry) => entry.names[0] === name)?.names
  if (!names?.[1] || (amount !== undefined && amount <= 1 && !unit)) return name
  const bare = (text: string) => text.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u')
  const ending = bare(names[1]).startsWith(bare(name)) ? names[1].slice(name.length) : undefined
  return ending !== undefined && ['', 'n', 'en', 'e', 'er', 's'].includes(ending) ? names[1] : name
}

export function toIngredient(choice: Suggestion, amount: number | undefined, amountMax: number | undefined, unit: string, more: Partial<Ingredient> = {}): Ingredient {
  const kept = unit === 'Stück' || !unit ? undefined : unit
  const base: Ingredient = { ...more, id: more.id ?? crypto.randomUUID(), name: nameFor(choice.name, amount, kept), amount, amountMax, unit: kept }
  // Eine Prise nach Geschmack soll nicht das ganze Rezept als unvollständig ausweisen.
  if (choice.food && amount === undefined && findEntry(choice.name)?.seasoning && choice.food.nutrients.kcal?.amount) {
    return { ...withFood(base, choice.food), ignoreNutrition: true }
  }
  return choice.food ? withFood({ ...base, ignoreNutrition: undefined }, choice.food) : { ...withFood(base, undefined), ignoreNutrition: true }
}
