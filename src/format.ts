import { addDays, toDate } from './data/days'
import { unitText } from './data/ingredients'
import type { Day, Ingredient, Meal, NutrientKey, NutrientSum, NutrientSums, Recipe } from './data/types'

const NBSP = '\u00a0'

export const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack']
export const MEAL_NAME: Record<Meal, string> =
  { breakfast: 'Frühstück', lunch: 'Mittagessen', dinner: 'Abendessen', snack: 'Snacks' }
export const TO_MEAL: Record<Meal, string> =
  { breakfast: 'zum Frühstück', lunch: 'zum Mittagessen', dinner: 'zum Abendessen', snack: 'zu den Snacks' }

export const NUTRIENT_NAME: Partial<Record<NutrientKey, string>> = {
  kcal: 'Kalorien', protein: 'Eiweiß', carbs: 'Kohlenhydrate', sugar: 'Zucker', fat: 'Fett',
  saturatedFat: 'Gesättigte Fettsäuren', fiber: 'Ballaststoffe', salt: 'Salz',
}

export const number = (value: number, digits = 0) =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: digits }).format(value)

/** Werte unter 10 mit einer Nachkommastelle, sonst gerundet. */
export const grams = (value: number) => `${number(value, value < 10 ? 1 : 0)}${NBSP}g`
export const kcal = (value: number) => `${number(value)}${NBSP}kcal`
export const kilos = (value: number) =>
  `${new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value)}${NBSP}kg`
export const portions = (value: number) => `${number(value, 2)}${NBSP}${value === 1 ? 'Portion' : 'Portionen'}`

/** Eine Summe, bei der alle Posten fehlen, ist unbekannt. */
export const known = (sum: NutrientSum | undefined, items = 1) => !!sum && (sum.amount > 0 || sum.missing < items)
/** „–“ für unbekannt, „mind.“ für unvollständig. */
export function sumText(sum: NutrientSum | undefined, format: (value: number) => string, items = 1): string {
  if (!sum || !known(sum, items)) return '–'
  return (sum.missing ? 'mind. ' : '') + format(sum.amount)
}
/** Wie sumText, zusätzlich mit „ca.“ für geschätzte Werte. */
export const roughText = (sum: NutrientSum | undefined, format: (value: number) => string) =>
  sumText(sum, (value) => (sum?.estimated ? 'ca. ' : '') + format(value))
export const kcalText = (sums: NutrientSums) => (known(sums.kcal) ? roughText(sums.kcal, kcal) : 'Kalorien unbekannt')

const FRACTIONS: [number, string][] = [[0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']]
/** Küchenübliche Schreibweise: „1½“ statt „1,5“, ab 10 gerundet. */
function kitchenNumber(value: number): string {
  if (value >= 10) return number(value)
  const whole = Math.floor(value + 0.02)
  const rest = value - whole
  if (Math.abs(rest) < 0.02) return number(whole)
  const sign = FRACTIONS.find(([part]) => Math.abs(part - rest) < 0.02)?.[1]
  return sign ? `${whole || ''}${sign}` : number(value, value < 1 ? 2 : 1)
}
/** Menge einer Zutat, etwa „200 g“ oder „2–3 Zehen“. Leer, wenn keine Menge bekannt ist. */
export function amountText({ amount, amountMax, unit }: Pick<Ingredient, 'amount' | 'amountMax' | 'unit'>, factor = 1): string {
  if (amount === undefined) return ''
  const metric = unit && /^(g|kg|ml|cl|dl|l)$/.test(unit)
  const show = (value: number) => (metric ? number(value, value < 10 ? 2 : 0) : kitchenNumber(value))
  const [low, high] = [amount * factor, amountMax === undefined ? undefined : amountMax * factor]
  const text = high === undefined ? show(low) : `${show(low)}–${show(high)}`
  return unit ? `${text}${NBSP}${unitText(unit, high ?? low)}` : text
}

export function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours && `${hours}${NBSP}Std.`, (rest || !hours) && `${rest}${NBSP}Min.`].filter(Boolean).join(' ')
}
export const totalMinutes = (recipe: Recipe) => (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0)

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('de-DE', options)
  return (day: Day) => formatter.format(toDate(day))
}
export const weekday = format({ weekday: 'long' })
export const weekdayShort = (day: Day) => weekday(day).slice(0, 2)
export const dateLong = format({ day: 'numeric', month: 'long' })
export const dateShort = format({ day: 'numeric', month: 'short' })
export const dateFull = format({ weekday: 'long', day: 'numeric', month: 'long' })
export const dayNumber = (day: Day) => String(toDate(day).getDate())
export const dayName = (day: Day, today: Day) =>
  day === today ? 'heute' : day === addDays(today, -1) ? 'gestern' : day === addDays(today, 1) ? 'morgen' : dateFull(day)

/** Versteht deutsche Eingaben: 78,4 und 78.4 sind gleich, 1.250 ist eintausendzweihundertfünfzig. */
export function parseNumber(text: string): number | undefined {
  let clean = text.replace(/\s/g, '')
  if (clean.includes(',') || /^[1-9]\d{0,2}(\.\d{3})+$/.test(clean)) clean = clean.replaceAll('.', '').replace(',', '.')
  return /^(\d+\.?\d*|\.\d+)$/.test(clean) ? Number(clean) : undefined
}
export const inputText = (value: number | undefined) =>
  value === undefined ? '' : String(Math.round(value * 100) / 100).replace('.', ',')

export function mealNow(date = new Date()): Meal {
  const hour = date.getHours() + date.getMinutes() / 60
  return hour < 10.5 ? 'breakfast' : hour < 15 ? 'lunch' : hour >= 17 && hour < 22 ? 'dinner' : 'snack'
}
