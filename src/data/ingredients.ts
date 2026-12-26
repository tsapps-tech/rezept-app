import type { Ingredient } from './types'

/**
 * Liest Zutatenzeilen aus getipptem oder kopiertem Text. Was sich nicht sicher deuten lässt,
 * bleibt im Namen stehen, und die ganze Zeile steht zusätzlich in originalText.
 */

/** Einheit, wie sie gespeichert wird, mit Mehrzahl und Schreibweisen. */
const UNITS: [unit: string, plural: string, spellings: string][] = [
  ['g', 'g', 'gr|gramm'], ['kg', 'kg', 'kilo|kilogramm'], ['mg', 'mg', 'milligramm'],
  ['ml', 'ml', 'milliliter'], ['cl', 'cl', 'zentiliter'], ['dl', 'dl', 'deziliter'], ['l', 'l', 'liter|ltr'],
  ['EL', 'EL', 'essl|esslöffel|eßlöffel'], ['TL', 'TL', 'teel|teelöffel'],
  ['Stück', 'Stück', 'stk|st|stücke'], ['Prise', 'Prisen', 'pr'], ['Msp.', 'Msp.', 'msp|messerspitze|messerspitzen'],
  ['Zehe', 'Zehen', 'knoblauchzehe|knoblauchzehen'], ['Bund', 'Bund', 'bd|bünde'], ['Dose', 'Dosen', 'ds'], ['Glas', 'Gläser', 'gl'],
  ['Packung', 'Packungen', 'pck|pkg|pack|pkt|päckchen|paket|pakete|pckg'], ['Becher', 'Becher', 'be'], ['Beutel', 'Beutel', 'btl|tüte|tüten'],
  ['Scheibe', 'Scheiben', 'schb'], ['Tasse', 'Tassen', ''], ['Würfel', 'Würfel', ''], ['Blatt', 'Blätter', 'blättchen'],
  ['Zweig', 'Zweige', 'zweiglein'], ['Stängel', 'Stängel', 'stiel|stiele|stengel'], ['Stange', 'Stangen', ''], ['Kopf', 'Köpfe', ''],
  ['Knolle', 'Knollen', ''], ['Handvoll', 'Handvoll', 'hand voll|hände voll'], ['Tropfen', 'Tropfen', ''], ['Spritzer', 'Spritzer', ''],
  ['Schuss', 'Schuss', 'schuß'], ['Flasche', 'Flaschen', 'fl'], ['Kugel', 'Kugeln', ''], ['Rolle', 'Rollen', ''],
  // Englische Angaben bleiben stehen, wie sie sind.
  ['cup', 'cups', ''], ['tbsp', 'tbsp', 'tbs|tablespoon|tablespoons'], ['tsp', 'tsp', 'teaspoon|teaspoons'], ['oz', 'oz', 'ounce|ounces'], ['lb', 'lb', 'lbs|pound|pounds'],
]
const unitOf = new Map(UNITS.flatMap(([unit, plural, spellings]) =>
  [unit, plural, ...spellings.split('|')].filter(Boolean).map((word) => [word.toLowerCase().replace(/\.$/, ''), unit] as const)))
const plurals = new Map(UNITS.map(([unit, plural]) => [unit, plural]))

/** Einheiten zur Auswahl im Editor. */
export const UNIT_CHOICES = UNITS.map(([unit]) => unit).filter((unit) => !['cup', 'tbsp', 'tsp', 'oz', 'lb', 'mg'].includes(unit))
export const unitText = (unit: string, amount: number) => (amount > 1 ? plurals.get(unit) ?? unit : unit)
/** Bekannte Schreibweise in gespeicherte Einheit, Unbekanntes bleibt. */
export const toUnit = (text: string) => unitOf.get(text.trim().toLowerCase().replace(/\.$/, '')) ?? (text.trim() || undefined)

const FRACTIONS: Record<string, number> =
  { '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅕': 1 / 5, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 }
const SIGNS = Object.keys(FRACTIONS).join('')
const NUMBER = String.raw`(?:\d+\s+\d+\s*[/⁄]\s*\d+|\d+\s*[/⁄]\s*\d+|\d+\s*[${SIGNS}]|[${SIGNS}]|\d{1,3}(?:\.\d{3})+(?!\d)|\d+(?:[.,]\d+)?)`
const AMOUNT = String.raw`(${NUMBER})(?:\s*(?:-|–|—|bis|oder)\s*(${NUMBER}))?`
const UNIT = String.raw`(${[...unitOf.keys()].sort((a, b) => b.length - a.length).map((unit) => unit.replace('.', '\\.')).join('|')})(?![\p{L}\d])\.?`
const SIZE = String.raw`((?:klein|groß|gehäuft|gestrichen|leicht gehäuft|gut gehäuft|knapp|geh|gestr|kl|gr)(?:e[rsnm]?)?\.?\s+)?`
const LEADING = new RegExp(`^${AMOUNT}\\s*x?\\s*(?:${SIZE}${UNIT})?(?:\\s+|$)`, 'iu')
const TRAILING = new RegExp(`^(\\p{L}.*?)[:\\s]\\s*${AMOUNT}\\s*(?:${UNIT})?$`, 'iu')
const WORDS: [RegExp, string][] = [
  [/^(?:eine[rnms]?|ein)\s+halbe[rsn]?\s+/i, '1/2 '], [/^halbe[rsn]?\s+/i, '1/2 '], [/^anderthalb\s+/i, '1 1/2 '],
  [/^(?:eine[rnms]?|ein)\s+/i, '1 '], [/^zwei\s+/i, '2 '], [/^drei\s+/i, '3 '], [/^vier\s+/i, '4 '],
]
const UNCOUNTED = /^(etwas|ein wenig|ein bisschen|ein paar|einige|nach belieben|nach geschmack|n\. ?b\.)\s+/i
const TASTE = /[\s,]*\b(nach geschmack|nach belieben|nach bedarf|zum abschmecken|n\. ?b\.)\s*$/i

function toNumber(text: string): number {
  const sign = [...text].find((char) => char in FRACTIONS)
  if (sign) return Number(text.replace(sign, '').trim() || 0) + FRACTIONS[sign]
  const fraction = /^(?:(\d+)\s+)?(\d+)\s*[/⁄]\s*(\d+)$/.exec(text)
  if (fraction) return Number(fraction[1] ?? 0) + Number(fraction[2]) / Number(fraction[3])
  return Number(/^\d{1,3}(\.\d{3})+$/.test(text) ? text.replaceAll('.', '') : text.replace(',', '.'))
}

const clean = (line: string) => line
  .replace(/[\u00a0\u2000-\u200a\u202f]/g, ' ').replace(/[\u200b-\u200f\ufeff]/g, '')
  // Emojis und Aufzählungszeichen am Anfang, eine Zahl mit Kästchen (1️⃣) bleibt als Zahl stehen.
  .replace(/[\ufe0f\u20e3]/g, '').replace(/^(?:[\s\-–—•·*▪▫◦‣►▶➤→✓✔✅☑☐□○●+>]|\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d)+/u, '')
  .replace(/(?:\s|\p{Extended_Pictographic}|\p{Emoji_Modifier})+$/u, '').replace(/\s+/g, ' ').trim()

export function parseIngredient(line: string): Ingredient {
  const text = clean(line)
  const ingredient: Ingredient = { id: crypto.randomUUID(), originalText: line.trim(), name: text }
  const notes: string[] = []
  let rest = text.replace(/^(?:ca\.?|circa|etwa|ungefähr)\s+(?=\d|[½⅓⅔¼¾])/i, '')
  for (const [pattern, digits] of WORDS) {
    // „Ein“ zählt nur vor einer Einheit oder einem Hauptwort, nicht in „ein wenig“.
    if (pattern.test(rest) && !UNCOUNTED.test(rest)) { rest = rest.replace(pattern, digits); break }
  }
  const leading = LEADING.exec(rest)
  const setAmount = (from: string, to: string | undefined, unit: string | undefined) => {
    const [low, high] = [toNumber(from), to === undefined ? undefined : toNumber(to)]
    if (!Number.isFinite(low) || low <= 0) return false
    ingredient.amount = low
    if (high !== undefined && Number.isFinite(high) && high > low) ingredient.amountMax = high
    if (unit) ingredient.unit = toUnit(unit)
    return true
  }
  if (leading) {
    if (setAmount(leading[1], leading[2], leading[4])) {
      rest = rest.slice(leading[0].length)
      if (leading[3]) notes.push(leading[3].trim())
      if (/^knoblauchzehe/i.test(leading[4] ?? '')) rest = `Knoblauch ${rest}`
    }
  } else if (UNCOUNTED.test(rest)) {
    notes.push(UNCOUNTED.exec(rest)![1])
    rest = rest.replace(UNCOUNTED, '')
  } else {
    // „Prise Salz“ ohne Zahl meint eine.
    const bare = new RegExp(`^${UNIT}\\s+(?=\\p{L})`, 'iu').exec(rest)
    const trailing = TRAILING.exec(rest.replace(/\s*\((?=[^)]*\d[^)]*\)$)([^)]*)\)$/, ' $1'))
    if (bare && !/^(g|l|st|be|fl|gl|pr)$/i.test(bare[1])) {
      ingredient.amount = 1
      ingredient.unit = toUnit(bare[1])
      rest = rest.slice(bare[0].length)
    } else if (trailing && setAmount(trailing[2], trailing[3], trailing[4])) rest = trailing[1]
  }
  if (TASTE.test(rest)) {
    notes.push(TASTE.exec(rest)![1])
    rest = rest.replace(TASTE, '')
  }
  // Klammern und alles nach dem ersten Komma sind Hinweise, etwa „fein gehackt“.
  rest = rest.replace(/\s*\(([^)]*)\)?/g, (_, inner: string) => { if (inner.trim()) notes.push(inner.trim()); return ' ' })
  const comma = /,(?!\d)/.exec(rest)
  if (comma && rest.slice(0, comma.index).trim()) {
    notes.push(rest.slice(comma.index + 1).trim())
    rest = rest.slice(0, comma.index)
  }
  rest = rest.replace(/^(?:von|of)\s+/i, '').replace(/[\s:;,.]+$/, '').replace(/\s+/g, ' ').trim()
  if (!rest) return { id: ingredient.id, originalText: ingredient.originalText, name: text }
  ingredient.name = rest
  const note = notes.filter(Boolean).join(', ')
  if (note) ingredient.note = note
  return ingredient
}

/** Zwischenüberschrift: endet mit Doppelpunkt oder beginnt mit „Für“, und enthält keine Menge. */
export function heading(line: string): string | undefined {
  const text = clean(line)
  const title = text.replace(/\s*:$/, '')
  const isHeading = title.length > 0 && title.length <= 60 && !new RegExp(`^${NUMBER}`).test(title)
    && (text.endsWith(':') || (/^für\s/i.test(title) && !/\d/.test(title.replace(/\d+\s*(personen|portionen)/i, ''))))
  return isHeading ? title : undefined
}

const SEASONING = /^(salz|meersalz|pfeffer|schwarzer pfeffer|muskat|muskatnuss|paprika|paprikapulver|chili|zucker|oregano|basilikum|thymian|kümmel|curry)$/i

/** Mehrere Zeilen. Überschriften werden zur Gruppe der folgenden Zutaten. */
export function parseIngredients(text: string): Ingredient[] {
  const found: Ingredient[] = []
  let group: string | undefined
  for (const line of text.split(/\r?\n/)) {
    if (!/[\p{L}\d]/u.test(line)) continue
    const title = heading(line)
    if (title !== undefined) {
      group = /^zutaten( für .*)?$/i.test(title) ? undefined : title
      continue
    }
    // „Salz und Pfeffer“ sind zwei Zutaten.
    const taste = TASTE.exec(clean(line))?.[1]
    const parts = clean(line).replace(TASTE, '').split(/\s*(?:,|\+|&|\bund\b)\s*/i)
    const items = parts.length > 1 && parts.every((part) => SEASONING.test(part))
      ? parts.map((part): Ingredient => ({ id: crypto.randomUUID(), originalText: line.trim(), name: part, note: taste }))
      : [parseIngredient(line)]
    found.push(...items.map((item) => (group ? { ...item, group } : item)))
  }
  return found
}

/** Liest ein Mengenfeld: „200“, „1/2“ oder „2-3“. */
export function parseAmount(text: string): Pick<Ingredient, 'amount' | 'amountMax'> {
  const { amount, amountMax, unit, name } = parseIngredient(`${text} Zutat`)
  return name === 'Zutat' && !unit ? { amount, amountMax } : {}
}
