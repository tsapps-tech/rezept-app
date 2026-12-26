import { parseIngredients } from '../data/ingredients'
import { newRecipe } from '../data/store'
import type { Recipe } from '../data/types'
import { readPage, readPost } from './page'
import type { Found, Imported, Missing } from './result'
import { cleanScan, readText } from './text'

export type { Imported } from './result'
export { appendText, cleanScan } from './text'

export const isInstagram = (url: string | undefined) => !!url && /^https?:\/\/(?:[\w-]+\.)*instagram\.com\//i.test(url)
/** Adresse der offiziellen Einbettung, die Instagram zum Anzeigen öffentlicher Beiträge anbietet. */
export function embedAddress(url: string | undefined): string | undefined {
  const match = isInstagram(url) ? /instagram\.com\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]+)/i.exec(url!) : null
  return match ? `https://www.instagram.com/${match[1].replace('reels', 'reel')}/${match[2]}/embed/captioned/` : undefined
}
/** Entfernt Anhänge, mit denen Instagram und andere das Teilen verfolgen. */
export function cleanLink(url: string): string {
  try {
    const link = new URL(url)
    for (const key of [...link.searchParams.keys()]) if (/^(?:igsh|igshid|fbclid|gclid|utm_.+)$/i.test(key)) link.searchParams.delete(key)
    return link.href
  } catch { return url }
}

function toRecipe(found: Found, kind: Recipe['source']['kind'], originalText?: string): Imported {
  const base = newRecipe()
  const url = found.url && cleanLink(found.url)
  const missing: Missing[] = []
  if (!found.servings) missing.push('servings')
  if (!found.ingredients.length) missing.push('ingredients')
  if (!found.steps.length) missing.push('steps')
  return {
    missing,
    recipe: {
      ...base, status: 'draft', title: found.title ?? '', servings: found.servings ?? base.servings,
      prepMinutes: found.prepMinutes, cookMinutes: found.cookMinutes, note: found.note,
      ingredients: parseIngredients(found.ingredients.join('\n')),
      steps: found.steps.map((text) => ({ id: crypto.randomUUID(), text, ingredientIds: [] })),
      statedPerServing: found.statedPerServing, nutritionFrom: found.statedPerServing ? 'source' : 'ingredients',
      source: { kind: isInstagram(url) ? 'instagram' : kind, url, author: found.author, originalText, importedAt: base.createdAt },
    },
  }
}

export const importText = (text: string, kind: 'text' | 'image' = 'text') => toRecipe(readText(text), kind, text.trim())

/** Aus Instagram geteilt: Link und Bildschirmtext als ein Text zum Weiterlesen. */
export function sharedPost(clipboard: string): string | undefined {
  const post = readPost(clipboard)
  return post && [post.url && cleanLink(post.url), cleanScan(post.text).trim()].filter(Boolean).join('\n')
}

/** Aus dem Browser geteilte Webseite. undefined heißt: Das ist etwas anderes, etwa gewöhnlicher Text. */
export function importPage(clipboard: string): (Imported & { image?: string }) | undefined {
  const page = readPage(clipboard)
  return page && { ...toRecipe(page.found, 'website'), image: page.image }
}

/** Nur der Link, wenn es sonst nichts zu lesen gibt. */
export function onlyLink(text: string): string | undefined {
  const link = /^\s*(https?:\/\/\S+)\s*$/i.exec(text)?.[1]
  return link && cleanLink(link)
}
