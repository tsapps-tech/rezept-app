import type { MainNutrient, Nutrients } from '../data/types'
import type { Found } from './result'
import { readText } from './text'
import { readServings } from './values'

/** Anfang der Daten, die der Kurzbefehl in die Zwischenablage legt. Gebaut wird er in kurzbefehl/bauen.py. */
export const SOURCE_MARK = 'REZEPT-APP-QUELLTEXT '
export const POST_MARK = 'REZEPT-APP-BEITRAG '
/** Fassung der ersten Anleitung vom 26.12.2026 zum Selbstbauen. Bleibt lesbar, falls sie jemand eingerichtet hat. */
export const PAGE_MARK = 'REZEPT-APP-SEITE '

/** Was von einer Webseite gebraucht wird. image ist eine Adresse oder das Foto selbst. */
interface Page { url: string; title: string; data: string[]; text: string; image?: string }

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü',
  szlig: 'ß', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', ndash: '–', eacute: 'é', egrave: 'è', ntilde: 'ñ',
}
/** Entfernt Formatierung. Manche Seiten kodieren Umlaute doppelt, deshalb zwei Durchgänge. */
function plain(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return ''
  const decode = (text: string) => text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) => {
    const code = dec ? Number(dec) : hex ? parseInt(hex, 16) : undefined
    return code === undefined ? ENTITIES[name] ?? all : code <= 0x10ffff ? String.fromCodePoint(code) : all
  })
  return decode(decode(String(value)).replace(/<(?:br|\/p|\/li|\/div)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ''))
    .replace(/[^\S\n]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim()
}

type Node = Record<string, unknown>
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value])
const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null
const hasType = (node: Node, type: string) => list(node['@type']).some((name) => String(name).endsWith(type))

function findRecipe(value: unknown, depth = 0): Node | undefined {
  if (depth > 6 || !isNode(value)) return undefined
  if (!Array.isArray(value) && hasType(value, 'Recipe')) return value
  for (const child of Object.values(value)) {
    const found = findRecipe(child, depth + 1)
    if (found) return found
  }
}

/** „PT1H20M“ wird 80. */
function isoMinutes(value: unknown): number | undefined {
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?)?/i.exec(String(value ?? ''))
  const minutes = match ? Number(match[1] ?? 0) * 1440 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0) : 0
  return Math.round(minutes) || undefined
}

function readYield(value: unknown): number | undefined {
  for (const entry of list(value).map(plain)) {
    const count = readServings(entry) ?? (/^\d{1,2}(?=$|\s+\p{Lu})/u.test(entry) ? parseInt(entry) : undefined)
    if (count && count <= 50) return count
  }
}

function readSteps(value: unknown): string[] {
  return list(value).flatMap((step) => {
    if (!isNode(step)) return plain(step).split('\n')
    if (step.itemListElement) return readSteps(step.itemListElement)
    return [plain(step.text) || plain(step.name)]
  }).map((step) => step.replace(/^(?:Schritt\s*)?\d{1,2}[.):]\s+/i, '').trim()).filter(Boolean)
}

const NUTRITION: [MainNutrient, string][] = [
  ['kcal', 'calories'], ['protein', 'proteinContent'], ['carbs', 'carbohydrateContent'], ['sugar', 'sugarContent'],
  ['fat', 'fatContent'], ['saturatedFat', 'saturatedFatContent'], ['fiber', 'fiberContent'],
]
/** Laut schema.org gelten die Werte je Portion. Nennt die Seite „100 g“ als Menge, passen sie nicht. */
function readNutrition(value: unknown): Nutrients | undefined {
  const node = list(value).find(isNode)
  if (!node || /\b100\s*(?:g|ml)\b/i.test(plain(node.servingSize))) return undefined
  const found: Nutrients = {}
  for (const [key, name] of NUTRITION) {
    const match = /(\d+(?:[.,]\d+)?)\s*(\p{L}*)/u.exec(plain(node[name]))
    if (!match) continue
    const unit = match[2].toLowerCase()
    const amount = Number(match[1].replace(',', '.'))
    if (key === 'kcal' && unit === 'kj') found.kcal = { amount: amount / 4.184, quality: 'stated' }
    else if (key === 'kcal' || unit === '' || unit.startsWith('g')) found[key] = { amount, quality: 'stated' }
  }
  return Object.keys(found).length ? found : undefined
}

function parseData(text: string): unknown {
  try { return JSON.parse(text) } catch { /* Viele Seiten setzen echte Zeilenumbrüche in ihre Daten, das ist nicht erlaubt. */ }
  try { return JSON.parse(text.replace(/[\u0000-\u001f]+/g, ' ')) } catch { return undefined }
}

const isWebLink = (value: unknown): value is string => typeof value === 'string' && /^https?:\/\//i.test(value)

/** Trennt „MARKE Adresse“ in der ersten Zeile vom Rest. */
function splitShared(clipboard: string, mark: string) {
  if (!clipboard.startsWith(mark)) return undefined
  const end = clipboard.indexOf('\n')
  const [first, rest] = end < 0 ? [clipboard, ''] : [clipboard.slice(0, end), clipboard.slice(end + 1)]
  return { url: /https?:\/\/\S+/i.exec(first)?.[0], rest }
}

/** Geteilter Instagram-Beitrag: der Link und der Text, der dabei auf dem Bildschirm stand. */
export function readPost(clipboard: string): { url?: string; text: string } | undefined {
  const shared = splitShared(clipboard, POST_MARK)
  return shared && { url: shared.url, text: shared.rest }
}

function decodePage(base64: string): string {
  const bytes = Uint8Array.from(atob(base64.replace(/\s/g, '')), (char) => char.charCodeAt(0))
  const charset = /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(new TextDecoder('latin1').decode(bytes.subarray(0, 4000)))?.[1]
  try { return new TextDecoder(charset ?? 'utf-8').decode(bytes) } catch { return new TextDecoder().decode(bytes) }
}

function readSource(url: string | undefined, html: string): Page {
  const metas = html.match(/<meta\b[^>]*>/gi) ?? []
  const meta = (name: string) => {
    const tag = metas.find((entry) => new RegExp(`(?:property|name)\\s*=\\s*["']?${name}["'\\s>]`, 'i').test(entry))
    const match = tag && /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag)
    return match ? plain(match[1] ?? match[2]) : ''
  }
  const body = html.replace(/<(script|style|noscript|svg|nav|header|footer|head)\b[\s\S]*?<\/\1>/gi, '\n').replace(/<!--[\s\S]*?-->/g, '')
  const canonical = (html.match(/<link\b[^>]*>/gi) ?? []).find((tag) => /rel\s*=\s*["']?canonical/i.test(tag))
  return {
    url: url ?? (plain(/\bhref\s*=\s*["']([^"']+)/i.exec(canonical ?? '')?.[1]) || meta('og:url')),
    title: meta('og:title') || plain(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]),
    data: [...html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1]),
    text: plain((/<main\b[\s\S]*<\/main>/i.exec(body)?.[0] ?? body).replace(/<\/(?:h\d|tr|section|article|ul|ol)>/gi, '\n')).slice(0, 20000),
    image: meta('og:image'),
  }
}

export function readPage(clipboard: string): { found: Found; image?: string } | undefined {
  // Ein selbst gebauter Kurzbefehl liefert nur Base64. „<“ am Anfang einer Seite ergibt dort immer „P“.
  const bareSource = /^\s*(?:77u\/)?[PCDIg][\w+/=\s]{200,}$/.test(clipboard)
  const source = splitShared(clipboard, SOURCE_MARK) ?? (bareSource ? { url: undefined, rest: clipboard } : undefined)
  let page: Partial<Page> | undefined
  try {
    page = source ? readSource(source.url, decodePage(source.rest))
      : clipboard.startsWith(PAGE_MARK) ? parseData(clipboard.slice(PAGE_MARK.length)) as Partial<Page> : undefined
  } catch { page = { url: source?.url } }
  if (!isNode(page)) return undefined
  const url = isWebLink(page.url) ? page.url : undefined
  const image = typeof page.image === 'string' && /^(?:https:\/\/|data:image\/)/i.test(page.image) ? page.image : undefined
  const recipe = list(page.data).map((text) => findRecipe(parseData(String(text)))).find(Boolean)
  if (!recipe) {
    // Ohne maschinenlesbares Rezept bleibt der sichtbare Text der Seite.
    const found = readText(String(page.text ?? ''))
    return { found: { ...found, title: plain(page.title) || found.title, url }, image }
  }
  const prepMinutes = isoMinutes(recipe.prepTime)
  const total = isoMinutes(recipe.totalTime)
  const cookMinutes = isoMinutes(recipe.cookTime) ?? (total && total > (prepMinutes ?? 0) ? total - (prepMinutes ?? 0) : undefined)
  const author = list(recipe.author)[0]
  return {
    image,
    found: {
      title: plain(recipe.name).slice(0, 120) || plain(page.title), url, prepMinutes, cookMinutes,
      servings: readYield(recipe.recipeYield),
      ingredients: list(recipe.recipeIngredient ?? recipe.ingredients).flatMap((line) => plain(line).split('\n')).filter(Boolean),
      steps: readSteps(recipe.recipeInstructions),
      statedPerServing: readNutrition(recipe.nutrition),
      author: plain(isNode(author) ? author.name : author) || undefined,
    },
  }
}
