import type {
  DiaryEntry, Food, Ingredient, NutrientKey, Nutrients, NutrientSums, Recipe, Snapshot,
} from './types'

export const MAIN: NutrientKey[] =
  ['kcal', 'protein', 'carbs', 'sugar', 'fat', 'saturatedFat', 'fiber', 'salt']

/** Werte einer Quelle als Summe mit einem Posten. Fehlende Hauptwerte werden als fehlend gezählt. */
export function toSums(nutrients: Nutrients, factor = 1, allEstimated = false): NutrientSums {
  const sums: NutrientSums = {}
  for (const key of new Set([...MAIN, ...Object.keys(nutrients) as NutrientKey[]])) {
    const value = nutrients[key]
    sums[key] = value
      ? { amount: value.amount * factor, estimated: value.quality === 'estimated' || (allEstimated && value.amount !== 0), missing: 0 }
      : { amount: 0, estimated: false, missing: 1 }
  }
  return sums
}

export function scale(sums: NutrientSums, factor: number): NutrientSums {
  const scaled: NutrientSums = {}
  for (const key of Object.keys(sums) as NutrientKey[]) {
    const sum = sums[key]
    if (sum) scaled[key] = { ...sum, amount: sum.amount * factor }
  }
  return scaled
}

/** Addiert Posten. Kennt ein Posten einen Nährstoff nicht, zählt er dort als fehlend, nie als 0. */
export function add(items: NutrientSums[]): NutrientSums {
  const keys = new Set([...MAIN, ...items.flatMap((item) => Object.keys(item) as NutrientKey[])])
  const total: NutrientSums = {}
  for (const key of keys) {
    const sum = { amount: 0, estimated: false, missing: 0 }
    for (const item of items) {
      const part = item[key]
      sum.amount += part?.amount ?? 0
      sum.estimated ||= part?.estimated ?? false
      sum.missing += part ? part.missing : 1
    }
    total[key] = sum
  }
  return total
}

/** Nährwerte einer Zutat fürs ganze Rezept. */
export function ingredientSums(ingredient: Ingredient, foods: Map<string, Food>): NutrientSums {
  const food = ingredient.foodId ? foods.get(ingredient.foodId) : undefined
  if (!food) return toSums({})
  if (ingredient.baseAmount !== undefined) return toSums(food.nutrients, ingredient.baseAmount / 100, ingredient.baseAmountEstimated)
  // Ohne Menge ist nur sicher, was gar nicht enthalten ist: Salz hat in jeder Menge 0 kcal, der Salzwert selbst fehlt.
  return toSums(Object.fromEntries(Object.entries(food.nutrients).filter(([, value]) => value?.amount === 0)))
}

export function recipePerServing(recipe: Recipe, foods: Map<string, Food>): NutrientSums {
  if (recipe.nutritionFrom === 'source') return toSums(recipe.statedPerServing ?? {})
  const parts = recipe.ingredients.filter((ingredient) => !ingredient.ignoreNutrition)
  // Ein Rezept ohne Zutaten hat unbekannte Nährwerte, nicht 0.
  if (!parts.length) return toSums({})
  return scale(add(parts.map((ingredient) => ingredientSums(ingredient, foods))), 1 / recipe.servings)
}

export function foodSnapshot(food: Food, takenAt: string): Snapshot {
  return structuredClone({
    name: food.name, brand: food.brand, source: food.source,
    per: { amount: 100, unit: food.per100 }, nutrients: toSums(food.nutrients), takenAt,
  })
}

export function recipeSnapshot(recipe: Recipe, foods: Map<string, Food>, takenAt: string): Snapshot {
  return structuredClone({
    name: recipe.title, source: { kind: 'recipe-source' },
    per: { amount: 1, unit: 'serving' as const }, nutrients: recipePerServing(recipe, foods),
    parts: recipe.ingredients.map((ingredient) => {
      const food = ingredient.foodId ? foods.get(ingredient.foodId) : undefined
      return {
        name: food?.name ?? ingredient.name,
        amount: ingredient.baseAmount === undefined ? undefined : ingredient.baseAmount / recipe.servings,
        unit: food?.per100, source: food?.source,
      }
    }),
    takenAt,
  })
}

export const eaten = (entry: DiaryEntry): NutrientSums =>
  scale(entry.snapshot.nutrients, entry.amount / entry.snapshot.per.amount)
