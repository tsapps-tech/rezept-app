import type { Found } from './result'
import { PER_SERVING, readMinutes, readNutrients, readServings } from './values'

/** Bedienelemente von Instagram und iPhone, die auf Bildschirmfotos mit erkannt werden. */
const NOISE = [
  /^\d{1,2}[:.]\d{2}(\s.{0,12})?$/, /^\d+\s?%$/, /^[\d.,]+\s?(Tsd\.?|Mio\.?|k|m)?$/i,
  /^(Gefällt|Liked by)\b.*(Mal|Personen|others|weitere)/i, /^(Alle|View all) .*(Kommentare|comments)/i,
  /^(Kommentieren|Kommentar hinzufügen|Add a comment).{0,4}$/i, /^\+?\s?(Folgen|Gefolgt|Follow|Following|Abonnieren)$/i,
  /^(Reels|Beiträge|Posts|Suchen|Startseite|Teilen|Senden|Antworten|Reply|Share)$/i,
  /^(Original-?Audio|Original audio)\b/i, /^\W*(mehr|weniger|more|less)$/i, /^(Übersetzung anzeigen|See translation)$/i,
  /^(Vor|Bearbeitet)\b.{0,6}\d+ (Sek|Min|Std|Stunde|Tag|Woche)/i, /^\d+ (Std|Tage?|Wochen?|hours?|days?|weeks?)\.?( ago)?$/i,
  /^\d{1,2}\. (Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)( \d{4})?$/i,
]
const LINK = /https?:\/\/[^\s<>"]+/gi
const BULLET = /^[\s\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D•●▪▫◦‣·∙*✓✔➤►→–—-]+/u
const NUMBERED = /^(?:(?:Schritt|Step)\s*\d{1,2}\s*[:.)-]?|\d{1,2}\s*[.)](?!\d)|\d️?⃣)\s*/iu

const bare = (line: string) => line.replace(BULLET, '').trim()
/** Überschriften stehen oft fett, in Großbuchstaben oder zwischen Zeichen. */
const HEADING = {
  ingredients: /^(?:die\s+)?(?:Zutaten(?:liste)?|Ingredients|Das brauchst du|Du brauchst|Ihr braucht|Was du brauchst|You(?:'|’)?ll need)\b/i,
  steps: /^(?:die\s+)?(?:Zubereitung(?!szeit)|Anleitung|So (?:geht(?:'|’)?s|wird(?:'|’)?s gemacht)|Und so geht(?:'|’)?s|Schritte|Arbeitsschritte|Instructions|Directions|Method|Preparation|How to(?: make it)?|Steps)\b/i,
  nutrition: /^(?:Nährwerte|Makros|Macros|Nutrition|Nährwertangaben)\b/i,
}
type Section = keyof typeof HEADING

const QUANTITY = /^(?:ca\.?\s*)?(?:\d|[½¼¾⅓⅔⅛])/
const UNIT = /^(?:ca\.?\s*)?[\d.,/½¼¾⅓⅔⅛\s–-]+(?:g|kg|mg|ml|cl|dl|l|EL|TL|Tassen?|Prisen?|Dosen?|Pck\.?|Päckchen|Packung(?:en)?|Pkg\.?|Becher|Bund|Zehen?|Stück|Stk\.?|Scheiben?|Handvoll|Stangen?|Zweige?|Blatt|Blätter|Würfel|Kugeln?|Gläser|Glas|Msp\.?|cups?|tbsp|tsp|oz|lbs?|cloves?)\b/i
const UNIT_BEHIND = /^[\p{L}\s,()-]{2,40}[:\s]\s*[\d.,/½¼¾⅓⅔⅛]+\s*(?:g|kg|ml|l|EL|TL|Stück)$/u
const LOOSE = /^(?:etwas|eine? (?:Prise|Handvoll|Schuss|Spritzer|halbe)|Prise|Salz\b|Pfeffer\b|nach (?:Geschmack|Belieben))/i

function looksLikeIngredient(line: string): boolean {
  const text = bare(line)
  if (NUMBERED.test(line) || text.length > 80 || /[.!?]$/.test(text) && text.split(' ').length > 6) return false
  if (UNIT.test(text) || UNIT_BEHIND.test(text)) return true
  if (text.length > 45) return false
  return LOOSE.test(text) || (QUANTITY.test(text) && /\p{L}{3}/u.test(text) && !/^\d+\s*(?:Min|Std|Stunde|Portion|Person|kcal|Uhr|Zutaten|Rezepte|ingredients)/i.test(text))
}

const isNutrition = (line: string) =>
  /\d\s*(?:kcal|Kalorien|calories)\b|\b(?:kcal|Kalorien)\s*:?\s*\d/i.test(line) || Object.keys(readNutrients(line)).length > 1

const INFO = /^(?:Portion(?:en)?|Personen|Serves|Servings|Ergibt|Für (?:\d+|zwei|vier|sechs) (?:Portionen|Personen)|(?:Zubereitungs|Vorbereitungs|Koch|Back|Gar|Ruhe|Arbeits|Gesamt)zeit|Vorbereitung|Dauer|Zeit|(?:Prep|Cook|Total)(?: time)?)\b\s*:?/i
const isInfo = (line: string) => {
  const text = bare(line)
  if (text.length > 60) return false
  return (INFO.test(text) && /\d|zwei|vier|sechs/.test(text))
    || /^(?:für\s+)?(?:ca\.?\s*)?\d+(?:\s*[-–]\s*\d+)?\s*(?:Portionen?|Personen|Minuten?|Min\.?|Std\.?|servings?)\.?$/i.test(text)
}

const isTags = (line: string) => /^(?:[#@][\p{L}\p{N}_.]+[\s,]*)+$/u.test(line.trim())

/**
 * Verbessert typische Fehler der Texterkennung. Aus „½“ wird oft „%“. Dann steht dort
 * ein Fragezeichen, damit niemand eine falsche Menge übernimmt.
 */
export const cleanScan = (text: string) => text.split('\n').map((line) => line
  .replace(/^\s*[e*°»«+©®¢=~]\s+(?=\S)/, '• ')
  .replace(/(\d\s?)m[iI1|](?=\s)/g, '$1ml')
  .replace(/^\s*(?:•\s*)?\S{0,3}%\s*(?=(?:EL|TL|Tassen?|Liter|l|kg|Bund|Dosen?)\s)/, '• ? ')
  .replace(/\s+[&@©®€§$£¥%]+$/, '')).join('\n')

/** Entfernt Bedienelemente, Hashtags und doppelte Leerzeilen. */
export function cleanLines(text: string): string[] {
  return text.normalize('NFC').replace(/\r\n?|\u2028|\u2029/g, '\n').replace(/[\u00a0\u2007\u202f\t]/g, ' ').split('\n')
    .map((line) => line.replace(/(?:\s+#[\p{L}\p{N}_]+)+\s*$/u, '').trim())
    .filter((line) => !isTags(line) && !NOISE.some((pattern) => pattern.test(line)) && !/^[.\-_–—•*⠀\s]+$/.test(line || 'x'))
    .filter((line, i, all) => line || all[i - 1])
}

/**
 * Hängt das nächste Bildschirmfoto an. Beim Weiterscrollen steht ein Teil des Textes auf beiden Fotos,
 * er wird nur einmal übernommen.
 */
export function appendText(old: string, added: string): string {
  if (!old.trim()) return added.trim()
  const before = cleanLines(old)
  const after = cleanLines(added)
  const key = (line: string) => line.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const last = before.length - 1
  // Die letzte Zeile kann am Bildrand abgeschnitten sein, deshalb zählen auch die Zeilen davor.
  for (let i = last; i >= Math.max(0, last - 4); i--) {
    const at = key(before[i]).length < 6 ? -1 : after.findIndex((line) => key(line) === key(before[i]))
    if (at >= 0) return [...before.slice(0, i), ...after.slice(at)].join('\n').trim()
  }
  return `${old.trim()}\n${added.trim()}`
}

const SENTENCE_END = /(?<!\b(?:[Cc]a|[Mm]in|[Ss]td|bzw|evtl|ggf|inkl|zzgl|z\.\s?B|\d|EL|TL|Pck))[.!?]["“)]?\s+(?=\p{Lu})/gu

/** Setzt umbrochene Zeilen wieder zusammen und trennt einen langen Absatz in einzelne Schritte. */
function toSteps(lines: string[]): string[] {
  const numbered = lines.filter((line) => NUMBERED.test(line)).length > 1
  const steps: string[] = []
  let open = false
  for (const line of lines) {
    if (!line) { if (!numbered) open = false; continue }
    const starts = NUMBERED.test(line) || (!numbered && BULLET.test(line))
    const text = bare(line.replace(NUMBERED, '')).replace(NUMBERED, '')
    if (!text) { open = false; if (starts) steps.push(''); continue }
    const previous = steps.at(-1)
    const continues = previous !== undefined && !starts
      && (previous === '' || numbered || (open && !/[.!?:]["“)]?$/.test(previous) && (previous.length > 38 || /^\p{Ll}/u.test(text))))
    if (continues) steps[steps.length - 1] = previous.endsWith('-') && /^\p{Ll}/u.test(text) ? previous.slice(0, -1) + text : `${previous} ${text}`.trim()
    else steps.push(text)
    open = true
  }
  const filled = steps.filter(Boolean)
  return filled.length === 1 && filled[0].length > 110
    ? filled[0].replace(SENTENCE_END, (end) => `${end.trim()}\n`).split('\n') : filled
}

function toTitle(line: string): string {
  // Vor der Beschreibung steht auf Bildschirmfotos der Kontoname.
  const text = bare(line).replace(/^@?(?=[a-z0-9]*[_.])[a-z0-9_.]{4,30}\s+(?=[^\s\p{Ll}])/u, '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/^(?:Rezept|Recipe)(?:\s+für)?\s*:?\s+/i, '')
    .replace(/\s+/g, ' ').replace(/^["„“]|["“”]$/g, '').trim()
  const short = text.length > 60 ? text.split(/(?<=[.!?])\s|\s[–|-]\s/)[0] : text
  return short.replace(/[.:!,\s]+$/, '').slice(0, 120)
}

/** Liest ein Rezept aus freiem Text, zum Beispiel aus einer Instagram-Beschreibung. */
export function readText(source: string): Found {
  const url = source.match(LINK)?.[0].replace(/[).,]+$/, '')
  const lines = cleanLines(source.replace(LINK, ''))
  const parts: Record<Section | 'intro', string[]> = { intro: [], ingredients: [], steps: [], nutrition: [] }
  const info: string[] = []
  let section: Section | 'intro' = 'intro'
  const hasHeading = (name: Section) => lines.some((line) => HEADING[name].test(bare(line)) && bare(line).length < 60)
  const headed = hasHeading('ingredients')
  const stepsHeaded = hasHeading('steps')

  for (const line of lines) {
    const text = bare(line)
    const heading = (Object.keys(HEADING) as Section[]).find((name) => HEADING[name].test(text))
    if (heading) {
      const [, before, rest = ''] = /^([^:]*):?\s*(.*)$/s.exec(text)!
      // „Zutaten für 4 Personen:“ ist eine Überschrift, „Zubereitung: 20 Min.“ eine Zeitangabe.
      const time = heading === 'steps' && rest.length < 25 && readMinutes(rest)
      if (time) { info.push(`Zubereitungszeit: ${rest}`); continue }
      if (before.length < 60 && (rest || text.length < 60)) {
        section = heading
        info.push(before.replace(HEADING[heading], ''))
        if (heading === 'nutrition') parts.nutrition.push(before)
        if (rest) {
          if (heading === 'ingredients' && /^(?:für\s+)?\d+\s*(?:Portionen|Personen)/i.test(rest)) info.push(rest)
          else parts[heading].push(...(heading === 'ingredients' && rest.includes(',') ? rest.split(/,\s+/) : [rest]))
        }
        continue
      }
    }
    if (section !== 'steps' && isInfo(line)) { info.push(text); continue }
    if (isNutrition(line) && !looksLikeIngredient(line) || (section === 'nutrition' && Object.keys(readNutrients(line)).length)) {
      parts.nutrition.push(text)
      continue
    }
    if (section === 'nutrition' && text) section = looksLikeIngredient(line) ? 'ingredients' : 'steps'
    if (section === 'intro' && !headed && looksLikeIngredient(line)) section = 'ingredients'
    else if (section === 'ingredients' && !stepsHeaded && text
      && (NUMBERED.test(line) || (text.length > 45 && !looksLikeIngredient(line)) || (/[.!]$/.test(text) && text.split(' ').length > 3))) section = 'steps'
    parts[section].push(line)
  }

  // „1/2 TL Salz“ oder „2 Möhren“ behalten ihre Zahl, nur das Zeichen davor entfällt.
  const ingredients = parts.ingredients.map(bare).filter(Boolean)
  const steps = toSteps(parts.steps)
  const intro = parts.intro.filter(Boolean)
  const titleLine = intro.find((line) => toTitle(line).length > 2 && /\p{L}{3}/u.test(line) && !/^@?[a-z0-9_.]+$/.test(line))
  const facts = [...info, ...intro].join('\n')
  const time = (pattern: RegExp) => {
    const line = [...info, ...intro].find((entry) => pattern.test(entry))
    return line ? readMinutes(line.slice(line.search(pattern))) : undefined
  }
  const prepMinutes = time(/Vorbereitung|Arbeitszeit|Prep/i)
  const total = time(/Gesamt|Zubereitungszeit|Dauer|Total|^Zeit/i)
  const cookMinutes = time(/Kochzeit|Backzeit|Garzeit|Cook/i) ?? (total ? Math.max(0, total - (prepMinutes ?? 0)) || undefined : undefined)
    ?? (prepMinutes ? undefined : info.map(readMinutes).find(Boolean))

  const nutritionText = parts.nutrition.join('\n')
  const nutrients = readNutrients(nutritionText)
  const known = Object.keys(nutrients).length > 0
  const servings = readServings(facts)
  const perServing = PER_SERVING.test(nutritionText) || servings === 1
  return {
    title: titleLine && toTitle(titleLine), servings, prepMinutes, cookMinutes, ingredients, steps, url,
    statedPerServing: known && perServing ? nutrients : undefined,
    // Gilt die Angabe für eine Portion oder für alles? Ohne Hinweis wird sie nicht als Nährwert übernommen.
    note: known && !perServing ? `Im Original steht, ohne Angabe ob pro Portion: ${parts.nutrition.join(', ')}` : undefined,
  }
}
