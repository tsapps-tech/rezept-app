/** Datenmodell der Rezept-App, Strukturversion 1. Erklärungen stehen in docs/datenmodell.md. */

export type Id = string // crypto.randomUUID()
export type Day = string // Kalendertag am Gerät, 'JJJJ-MM-TT', ohne Zeitzone
export type Timestamp = string // Zeitpunkt in UTC, ISO 8601

/** Gemeinsame Felder. Gelöschtes bleibt als Vermerk stehen, damit ein späterer Abgleich es erkennt. */
export interface Base {
  id: Id
  createdAt: Timestamp
  updatedAt: Timestamp
  deletedAt?: Timestamp
}

// ---------- Nährwerte ----------

export type MainNutrient =
  | 'kcal' | 'protein' | 'carbs' | 'sugar' | 'fat' | 'saturatedFat' | 'fiber' | 'salt'
/** Hauptwerte in kcal und g. Mikronährstoffe tragen die Einheit im Namen, etwa 'iron_mg'. */
export type NutrientKey = MainNutrient | `${string}_mg` | `${string}_ug`

/**
 * stated: steht auf der Packung oder in der Quelle
 * reference: Durchschnittswert einer Nährwerttabelle
 * estimated: geschätzt, vom Nutzer oder von der Quelle so bezeichnet
 */
export type Quality = 'stated' | 'reference' | 'estimated'

export interface NutrientValue {
  amount: number
  quality: Quality
  /** Nur wenn der Wert aus einer anderen Quelle stammt als das Lebensmittel. */
  source?: SourceKind
}
/** Fehlt ein Schlüssel, ist der Wert unbekannt. Eine 0 bedeutet: sicher nichts enthalten. */
export type Nutrients = Partial<Record<NutrientKey, NutrientValue>>

export type SourceKind = 'bls' | 'openfoodfacts' | 'own' | 'recipe-source' | (string & {})
export interface FoodSource {
  kind: SourceKind
  /** Kennung in der Quelle: Barcode oder BLS-Schlüssel */
  externalId?: string
  /** Ausgabe der Quelle, etwa '4.0' */
  version?: string
  fetchedAt?: Timestamp
}

/** Summe mehrerer Posten. missing > 0 heißt: "mindestens amount". */
export interface NutrientSum {
  amount: number
  estimated: boolean
  missing: number
}
export type NutrientSums = Partial<Record<NutrientKey, NutrientSum>>

// ---------- Lebensmittel ----------

export type BaseUnit = 'g' | 'ml'

export interface Food extends Base {
  name: string
  brand?: string
  barcode?: string
  /** Nährwerte gelten je 100 dieser Einheit. */
  per100: BaseUnit
  nutrients: Nutrients
  /** Etwa { label: 'Stück', amount: 60 }, amount in der Einheit von per100 */
  portions: { id: Id; label: string; amount: number }[]
  /** g je ml. Nur damit darf zwischen Gramm und Milliliter umgerechnet werden. */
  density?: number
  source: FoodSource
  /** Vom Nutzer geändert: Aktualisieren aus der Quelle überschreibt dann nichts ungefragt. */
  edited: boolean
  favorite: boolean
}

// ---------- Rezepte ----------

export interface Ingredient {
  id: Id
  /** Zwischenüberschrift, etwa "Für die Soße" */
  group?: string
  /** Zeile, wie sie importiert wurde */
  originalText?: string
  name: string
  /** fehlt bei "nach Geschmack" */
  amount?: number
  amountMax?: number
  unit?: string
  note?: string
  /** Verknüpftes Lebensmittel, ohne Verknüpfung fehlen die Nährwerte */
  foodId?: Id
  /** Menge in der Einheit des Lebensmittels, fürs ganze Rezept */
  baseAmount?: number
  baseAmountEstimated?: boolean
  /** Zählt nicht mit und gilt nicht als fehlend, etwa Pfeffer oder Wasser. Entscheidet der Nutzer. */
  ignoreNutrition?: boolean
}

export interface Step {
  id: Id
  text: string
  minutes?: number
  ingredientIds: Id[]
}

export interface Recipe extends Base {
  title: string
  /** draft: importiert oder nur als Link gespeichert, noch nicht geprüft */
  status: 'draft' | 'ready'
  servings: number
  prepMinutes?: number
  cookMinutes?: number
  /** Gewicht des fertigen Gerichts, für Einträge in Gramm statt in Portionen */
  cookedWeight?: number
  imageId?: Id
  ingredients: Ingredient[]
  steps: Step[]
  categoryIds: Id[]
  favorite: boolean
  note?: string
  source: {
    kind: 'manual' | 'website' | 'instagram' | 'text' | 'image'
    url?: string
    author?: string
    originalText?: string
    imageIds?: Id[]
    importedAt?: Timestamp
  }
  /** Nährwerte je Portion laut Quelle. Getrennt von der eigenen Berechnung. */
  statedPerServing?: Nutrients
  nutritionFrom: 'ingredients' | 'source'
}

export interface Category extends Base {
  name: string
  order: number
}

/** Bilder werden nie geändert, nur ersetzt. ArrayBuffer statt Blob, weil Safari damit zuverlässiger ist. */
export interface Image extends Base {
  data: ArrayBuffer
  mime: string
  width: number
  height: number
}

// ---------- Tagebuch ----------

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack'

/** Kopie aller Angaben zum Zeitpunkt des Eintrags. Wird durch Änderungen am Original nie berührt. */
export interface Snapshot {
  name: string
  brand?: string
  source: FoodSource
  /** Nährwerte gelten für diese Menge. */
  per: { amount: number; unit: BaseUnit | 'serving' }
  nutrients: NutrientSums
  /** Nur bei Rezepten: Woraus sich die Werte ergaben, je Portion */
  parts?: { name: string; amount?: number; unit?: string; source?: FoodSource }[]
  takenAt: Timestamp
}

export interface DiaryEntry extends Base {
  day: Day
  meal: Meal
  order: number
  kind: 'food' | 'recipe' | 'quick'
  /** Nur Verweise zum Wiederfinden. Gerechnet wird ausschließlich mit snapshot. */
  foodId?: Id
  recipeId?: Id
  planEntryId?: Id
  /** Gegessene Menge in der Einheit von snapshot.per */
  amount: number
  /** Eingabe, wie sie angezeigt wird, etwa 2 "Stück" */
  entered?: { amount: number; unit: string }
  snapshot: Snapshot
}

export interface Weight extends Base {
  day: Day
  kg: number
  note?: string
}

/** Ein neues Ziel gilt ab validFrom. Frühere Tage behalten ihr damaliges Ziel. */
export interface Goal extends Base {
  validFrom: Day
  nutrients: Partial<Record<NutrientKey, number>>
  weightKg?: number
}

// ---------- Planung ----------

export interface PlanEntry extends Base {
  day: Day
  meal: Meal
  order: number
  recipeId?: Id
  foodId?: Id
  /** Freier Text, etwa "Essen gehen" */
  text?: string
  /** Portionen bei Rezepten, sonst Menge in der Einheit des Lebensmittels */
  amount: number
}

export interface ShoppingItem extends Base {
  name: string
  foodId?: Id
  amount?: number
  unit?: string
  origin: 'plan' | 'manual'
  /** Gleicher Schlüssel = gleiche Zeile. So bleiben Haken beim Neuberechnen erhalten. */
  mergeKey: string
  planEntryIds: Id[]
  checked: boolean
  /** Menge beim Abhaken. Wird später mehr gebraucht, erscheint nur der Rest wieder. */
  checkedAmount?: number
}

export interface Setting extends Base {
  value: unknown
}

/** Gehört nur zu diesem Gerät und kommt nicht in die Sicherung, etwa "letzte Sicherung". */
export interface DeviceState {
  key: string
  value: unknown
}
