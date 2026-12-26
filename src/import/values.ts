import type { MainNutrient, Nutrients } from '../data/types'

const WORDS: Record<string, number> = {
  eine: 1, einen: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, acht: 8, zehn: 10, zwölf: 12,
}
const AMOUNT = `(\\d{1,2}|${Object.keys(WORDS).join('|')})(?:\\s*(?:-|–|bis)\\s*\\d{1,2})?`
const PEOPLE = '(?:Portion(?:en)?|Person(?:en)?|Pers\\.?|Port\\.|servings?|people|persons?)'
const SERVINGS = [
  new RegExp(`(?<![\\d.,])${AMOUNT}\\s*${PEOPLE}(?![a-zäöü])`, 'i'),
  new RegExp(`(?:${PEOPLE}|serves|ergibt|reicht für)\\s*:?\\s*(?:ca\\.?\\s*)?${AMOUNT}(?!\\s*(?:g|kg|ml|l|min|kcal|%)\\b)(?![\\d.,])`, 'i'),
]

/** Portionen aus Angaben wie „für 4 Personen“, „Portionen: 2“ oder „serves 4“. Bei „2-3“ zählt die kleinere Zahl. */
export function readServings(text: string): number | undefined {
  for (const pattern of SERVINGS) {
    // „450 kcal pro 1 Portion“ sagt nichts darüber, wie viele das Rezept ergibt.
    const match = pattern.exec(text.replace(/\b(?:pro|je|per)\s+(?:1\s+)?(?:Portion|Person|serving)/gi, ''))
    const value = match && (WORDS[match[1].toLowerCase()] ?? Number(match[1]))
    if (value && value <= 50) return value
  }
}

const HOURS = /(\d+(?:[.,]\d+)?|½|\d+\s*½)\s*(?:Stunden?|Std\.?|hours?|hrs?|h)(?![a-zäöü])/i
const MINUTES = /(\d+)(?:\s*(?:-|–|bis)\s*(\d+))?\s*(?:Minuten?|Min\.?|minutes?|mins?|′|')(?![a-zäöü])/i

/** Minuten aus „1 Std. 20 Min.“ oder „20-25 Minuten“. Bei einem Bereich zählt die größere Zahl. */
export function readMinutes(text: string): number | undefined {
  const hours = HOURS.exec(text)?.[1]
  const minutes = MINUTES.exec(text)
  if (!hours && !minutes) return undefined
  const hourValue = hours ? (parseFloat(hours.replace(',', '.')) || 0) + (hours.includes('½') ? 0.5 : 0) : 0
  return Math.round(hourValue * 60) + Number(minutes?.[2] ?? minutes?.[1] ?? 0) || undefined
}

const NUTRIENTS: [MainNutrient, string][] = [
  ['saturatedFat', 'gesättigte Fettsäuren|davon gesättigte?|saturated fat'],
  ['protein', 'Eiwei(?:ß|ss)|Proteine?|EW'],
  ['carbs', 'Kohlenhydrate|Carbs|Carbohydrates|KH'],
  ['fat', 'Fett|Fat'],
  ['sugar', 'Zucker|Sugar'],
  ['fiber', 'Ballaststoffe|Fib(?:er|re)'],
  ['salt', 'Salz|Salt'],
]
const NUMBER = '(\\d{1,4}(?:[.,]\\d{1,2})?)'
const toNumber = (text: string) => Number(text.replace(',', '.'))

export function readNutrients(text: string): Nutrients {
  const found: Nutrients = {}
  const energy = new RegExp(`${NUMBER}\\s*(?:kcal|Kalorien|calories|cal)\\b|(?:kcal|Kalorien|calories)\\s*:?\\s*${NUMBER}`, 'i').exec(text)
  if (energy) found.kcal = { amount: toNumber(energy[1] ?? energy[2]), quality: 'stated' }
  // Entweder steht die Menge immer vor dem Namen („35 g Eiweiß“) oder immer dahinter („Eiweiß: 35 g“).
  const names = NUTRIENTS.map(([, name]) => name).join('|')
  const behind = new RegExp(`(?:^|[^a-zäöü])(?:${names})\\s*:?\\s*(?:ca\\.?\\s*)?${NUMBER}\\s*g\\b`, 'i').exec(text)
  const before = new RegExp(`${NUMBER}\\s*g\\s*(?:${names})(?![a-zäöü])`, 'i').exec(text)
  const nameFirst = behind && (!before || behind.index < before.index)
  for (const [key, name] of NUTRIENTS) {
    const match = nameFirst
      ? new RegExp(`(?:^|[^a-zäöü])(?:${name})\\s*:?\\s*(?:ca\\.?\\s*)?${NUMBER}\\s*g\\b`, 'i').exec(text)
      : new RegExp(`${NUMBER}\\s*g\\s*(?:${name})(?![a-zäöü])`, 'i').exec(text)
    if (match) found[key] = { amount: toNumber(match[1]), quality: 'stated' }
  }
  return found
}
export const PER_SERVING = /\b(?:pro|je|per)\s+(?:1\s+)?(?:Portion|Person|serving|Port\.)|\bp\.\s?P\./i
