import { byBls, findEntry, plain } from './catalog'
import { parseAmount } from './ingredients'
import { newBase } from './store'
import type { Food, Id, Ingredient, NutrientKey, Nutrients, Recipe } from './types'

/** Ordnet Zutaten Lebensmitteln zu und rechnet ihre Mengen in Gramm um. */

// ---------- Bundeslebensmittelschlüssel ----------

/** Ein Wert, [Wert] für ungenaue Angaben der Quelle, null für keine Angabe. */
type Cell = number | [number] | null
export interface BlsFile { version: string; keys: NutrientKey[]; foods: [code: string, name: string, ...values: Cell[]][] }
export interface BlsFood { code: string; name: string; search: string; nutrients: Nutrients }
export interface Bls { version: string; foods: BlsFood[]; byCode: Map<string, BlsFood> }

export function readBls(file: BlsFile): Bls {
  const foods = file.foods.map(([code, name, ...values]): BlsFood => {
    const nutrients: Nutrients = {}
    values.forEach((cell, i) => {
      if (cell !== null) nutrients[file.keys[i]] = Array.isArray(cell) ? { amount: cell[0], quality: 'estimated' } : { amount: cell, quality: 'reference' }
    })
    return { code, name, search: plain(name), nutrients }
  })
  return { version: file.version, foods, byCode: new Map(foods.map((food) => [food.code, food])) }
}

let loading: Promise<Bls> | undefined
/** Erst laden, wenn die Daten gebraucht werden. Die Datei liegt im Speicher der App und funktioniert offline. */
export function loadBls(): Promise<Bls> {
  loading ??= fetch('./bls.json').then(async (response) => {
    if (!response.ok) throw new Error('Lebensmitteldaten fehlen')
    return readBls(await response.json() as BlsFile)
  }).catch((error) => { loading = undefined; throw error })
  return loading
}

/** Kopie für die eigene Datenbank. Dort stehen nur Lebensmittel, die wirklich vorkommen. */
export function foodFromBls(item: BlsFood, version: string): Food {
  const entry = byBls.get(item.code)
  return {
    ...newBase(), name: item.name, per100: 'g', nutrients: item.nutrients, density: entry?.density,
    portions: Object.entries(entry?.weights ?? {}).map(([label, amount]) => ({ id: crypto.randomUUID(), label, amount })),
    source: { kind: 'bls', externalId: item.code, version }, edited: false, favorite: false,
  }
}

export function searchBls(bls: Bls, text: string, limit = 40): BlsFood[] {
  const words = plain(text).split(' ').filter(Boolean)
  if (!words.length) return []
  // Bei häufigen Zutaten steht der passende Eintrag oben, „Zwiebel“ heißt im BLS nämlich „Speisezwiebel roh“.
  const usual = findEntry(text)?.bls
  const rank = ({ code, search }: BlsFood) => (code === usual ? -10_000 : 0)
    + (search.startsWith(words[0]) ? 0 : ` ${search}`.includes(` ${words[0]}`) ? 1 : 2) * 1000 + search.length
  return bls.foods.filter(({ code, search }) => code === usual || words.every((word) => search.includes(word)))
    .sort((a, b) => rank(a) - rank(b)).slice(0, limit)
}

// ---------- Gewicht ----------

const ML: Record<string, number> = { ml: 1, cl: 10, dl: 100, l: 1000 }
const G: Record<string, number> = { g: 1, kg: 1000, mg: 0.001, oz: 28.35, lb: 453.6 }
const SPOON: Record<string, number> = { EL: 15, TL: 5 }
const SAME: Record<string, string> = { tbsp: 'EL', tsp: 'TL' }

export interface Weight { amount: number; estimated: boolean }

/** Menge in der Einheit des Lebensmittels. undefined, wenn sie sich nicht herleiten lässt: Dann wird nicht geraten. */
export function weigh(ingredient: Ingredient, food: Food): Weight | undefined {
  if (ingredient.amount === undefined) return undefined
  const range = ingredient.amountMax !== undefined
  const amount = range ? (ingredient.amount + ingredient.amountMax!) / 2 : ingredient.amount
  const entry = findEntry(ingredient.name)
  const density = food.density ?? entry?.density
  const result = (value: number, estimated: boolean): Weight => ({ amount: Math.round(value * 100) / 100, estimated: estimated || range })
  const unit = SAME[ingredient.unit ?? ''] ?? ingredient.unit ?? 'Stück'

  /** Von Gramm oder Milliliter in die Einheit des Lebensmittels. */
  const convert = (value: number, from: 'g' | 'ml', estimated: boolean) => {
    if (from === food.per100) return result(value, estimated)
    if (density) return result(from === 'ml' ? value * density : value / density, estimated)
    // Mehl oder Zucker in ml: über das Gewicht eines Esslöffels, das ist nur geschätzt.
    const spoon = entry?.weights.EL
    return spoon && from === 'ml' ? result(value * spoon / SPOON.EL, true) : undefined
  }
  if (unit in G) return convert(amount * G[unit], 'g', false)
  if (unit in ML) return convert(amount * ML[unit], 'ml', false)

  // Steht das Gewicht daneben, etwa „1 Dose Tomaten (400 g)“, zählt es und nicht der übliche Wert.
  const noted = ingredient.note?.match(/abtropfgewicht\D*(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i) ?? ingredient.note?.match(/(?<![\d/.,–-])(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i)
  if (noted) {
    const each = parseAmount(noted[1]).amount
    // Bei mehreren Dosen bleibt offen, ob das Gewicht für eine oder für alle gilt.
    if (each) return convert(amount * each, noted[2].toLowerCase() as 'g' | 'ml', amount !== 1 && !/(?:^|\s)(je|à|a)\s/i.test(ingredient.note!))
  }
  const portion = food.portions.find(({ label }) => label === unit)
  if (portion) return result(amount * portion.amount, food.source.kind !== 'own')
  if (entry?.weights[unit]) return convert(amount * entry.weights[unit], 'g', true)
  if (unit in SPOON) return convert(amount * SPOON[unit], 'ml', true)
  return undefined
}

/** Setzt Lebensmittel und Gewicht. Ohne Lebensmittel verschwinden beide. */
export function withFood(ingredient: Ingredient, food: Food | undefined): Ingredient {
  const { foodId, baseAmount, baseAmountEstimated, ...rest } = ingredient
  if (!food) return rest
  const weight = weigh(rest, food)
  return { ...rest, foodId: food.id, ...(weight && { baseAmount: weight.amount, ...(weight.estimated && { baseAmountEstimated: true }) }) }
}

// ---------- Zuordnung ----------

/** Findet das Lebensmittel zu einem Namen: zuerst, was der Nutzer früher gewählt hat, dann die häufigen Zutaten. */
export function findFood(name: string, foods: Map<Id, Food>, recipes: Recipe[], bls: Bls | undefined): Food | undefined {
  const wanted = plain(name)
  if (!wanted) return undefined
  for (const recipe of recipes) {
    for (const ingredient of recipe.ingredients) {
      const food = ingredient.foodId && plain(ingredient.name) === wanted ? foods.get(ingredient.foodId) : undefined
      if (food) return food
    }
  }
  const code = findEntry(name)?.bls
  if (!code) return undefined
  const known = [...foods.values()].find((food) => food.source.kind === 'bls' && food.source.externalId === code)
  const item = bls?.byCode.get(code)
  return known ?? (item && foodFromBls(item, bls!.version))
}
