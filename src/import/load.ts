import { cleanLink, importPage, type Imported } from '.'
import { decodePage } from './page'

/**
 * Browser dürfen fremde Seiten nicht direkt lesen. cors.dev holt die öffentliche Seite und reicht sie weiter,
 * kostenlos und ohne Anmeldung. Der Dienst erfährt nur die Adresse. Zum Wechseln genügt diese Zeile.
 */
const RELAY = 'https://proxy.cors.dev/'

/** Diese Dienste verbieten automatisches Auslesen in ihren Bedingungen. */
const NOT_READABLE = /(?:^|\.)(?:instagram|facebook|threads|tiktok|pinterest)\.[a-z.]+$|(?:^|\.)(?:fb\.watch|pin\.it)$/i
export function canLoad(url: string): boolean {
  try { return !NOT_READABLE.test(new URL(url).hostname) } catch { return false }
}

async function load(url: string, milliseconds: number): Promise<Response> {
  if (!canLoad(url)) throw new Error('Diese Seite darf nicht ausgelesen werden')
  const options = () => ({ credentials: 'omit' as const, referrerPolicy: 'no-referrer' as const, signal: AbortSignal.timeout(milliseconds) })
  // Einige Seiten erlauben den direkten Weg, dann bleibt der Dienst außen vor.
  const direct = await fetch(url, options()).catch(() => undefined)
  const answer = direct?.ok ? direct : await fetch(RELAY + url, options())
  if (!answer.ok) throw new Error(`Antwort ${answer.status}`)
  return answer
}

export async function loadRecipe(link: string): Promise<Imported & { image?: string }> {
  const url = cleanLink(link).replace(/#.*$/, '')
  const answer = await load(url, 20_000)
  return importPage(url, decodePage(new Uint8Array(await answer.arrayBuffer()), answer.headers.get('content-type')))
}

export const loadImage = async (url: string) => new File([await (await load(url, 15_000)).blob()], 'foto')
