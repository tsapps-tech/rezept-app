import type { MainNutrient, Nutrients } from '../data/types'
import type { Found } from './result'
import { readText } from './text'
import { readServings } from './values'

/** Was von einer Webseite gebraucht wird. image ist eine Adresse oder das Foto selbst. */
interface Page { title: string; data: string[]; text: string; image?: string }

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

/** Ältere Seiten sind nicht in UTF-8 gespeichert und nennen ihren Zeichensatz am Anfang. */
export function decodePage(bytes: Uint8Array, header?: string | null): string {
  const pattern = /charset\s*=\s*["']?([\w-]+)/i
  const charset = pattern.exec(header ?? '')?.[1] ?? pattern.exec(new TextDecoder('latin1').decode(bytes.subarray(0, 4000)))?.[1]
  try { return new TextDecoder(charset ?? 'utf-8').decode(bytes) } catch { return new TextDecoder().decode(bytes) }
}

function readSource(html: string): Page {
  const metas = html.match(/<meta\b[^>]*>/gi) ?? []
  const meta = (name: string) => {
    const tag = metas.find((entry) => new RegExp(`(?:property|name)\\s*=\\s*["']?${name}["'\\s>]`, 'i').test(entry))
    const match = tag && /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag)
    return match ? plain(match[1] ?? match[2]) : ''
  }
  const body = html.replace(/<(script|style|noscript|svg|nav|header|footer|head)\b[\s\S]*?<\/\1>/gi, '\n').replace(/<!--[\s\S]*?-->/g, '')
  return {
    title: meta('og:title') || plain(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]),
    data: [...html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1]),
    text: plain((/<main\b[\s\S]*<\/main>/i.exec(body)?.[0] ?? body).replace(/<\/(?:h\d|tr|section|article|ul|ol)>/gi, '\n')).slice(0, 20000),
    image: meta('og:image'),
  }
}

/** Liest das Rezept aus dem Quelltext einer Webseite. */
export function readPage(url: string, html: string): { found: Found; image?: string } {
  const page = readSource(html)
  const image = page.image && URL.canParse(page.image, url) ? new URL(page.image, url).href : undefined
  const recipe = page.data.map((text) => findRecipe(parseData(text))).find(Boolean)
  if (!recipe) {
    // Ohne maschinenlesbares Rezept bleibt der sichtbare Text der Seite.
    const found = readText(page.text)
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
