import type { MainNutrient, Nutrients } from '../data/types'
import type { Found } from './result'
import { readText } from './text'
import { readServings } from './values'

/** Beginn der Daten, die der Kurzbefehl in die Zwischenablage legt. */
export const PAGE_MARK = 'REZEPT-APP-SEITE '

/** Inhalt einer Webseite, wie ihn das Skript im Kurzbefehl liefert. */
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

export function readPage(clipboard: string): { found: Found; image?: string } | undefined {
  if (!clipboard.startsWith(PAGE_MARK)) return undefined
  const page = parseData(clipboard.slice(PAGE_MARK.length)) as Partial<Page> | undefined
  if (!isNode(page)) return undefined
  const url = isWebLink(page.url) ? page.url : undefined
  const image = typeof page.image === 'string' && page.image.startsWith('data:image/') ? page.image : undefined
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

/**
 * Skript für die Aktion „JavaScript auf Webseite ausführen“. Es liest nur die gerade geöffnete Seite und
 * bleibt absichtlich klein: Einmal auf dem iPhone eingerichtet, lässt es sich nicht von hier aus erneuern.
 */
export const PAGE_SCRIPT = `(async () => {
  const meta = (name) => document.querySelector('meta[property="' + name + '"]')?.content;
  const page = {
    url: location.href,
    title: meta('og:title') || document.title,
    data: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).filter((t) => t.includes('Recipe')),
    text: (document.querySelector('[itemtype*="schema.org/Recipe"]') || document.querySelector('main') || document.body).innerText.slice(0, 20000)
  };
  const photo = async () => {
    const answer = await fetch(meta('og:image'), { credentials: 'omit' });
    const bitmap = await createImageBitmap(await answer.blob());
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    page.image = canvas.toDataURL('image/jpeg', 0.8);
  };
  await Promise.race([photo().catch(() => {}), new Promise((done) => setTimeout(done, 2500))]);
  completion('${PAGE_MARK}' + JSON.stringify(page));
})();`
