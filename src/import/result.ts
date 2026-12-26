import type { Nutrients, Recipe } from '../data/types'

/** Was beim Lesen gefunden wurde. Fehlt etwas, bleibt das Feld leer, geraten wird nichts. */
export interface Found {
  title?: string
  servings?: number
  prepMinutes?: number
  cookMinutes?: number
  /** Eine Zutat pro Zeile, Zwischenüberschriften enden mit einem Doppelpunkt. */
  ingredients: string[]
  steps: string[]
  statedPerServing?: Nutrients
  note?: string
  url?: string
  author?: string
}

export type Missing = 'servings' | 'ingredients' | 'steps'

/** Ein ungespeichertes Rezept, das der Nutzer im Editor prüft. */
export interface Imported { recipe: Recipe; missing: Missing[] }
