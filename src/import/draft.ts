import type { Imported } from './result'

const KEY = 'import-text'
export interface TextDraft { text: string; fromImage: boolean }
export const EMPTY: TextDraft = { text: '', fromImage: false }

/**
 * Der noch nicht geprüfte Text. Wechselt man für das nächste Bildschirmfoto zu Instagram, beendet das iPhone
 * die App manchmal im Hintergrund. Der Text soll dann noch da sein.
 */
export function loadDraft(): TextDraft {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return EMPTY }
}
export function storeDraft(draft: TextDraft) {
  if (draft.text) localStorage.setItem(KEY, JSON.stringify(draft))
  else localStorage.removeItem(KEY)
}

let review: Imported | undefined
/** Übergabe an den Editor. Nach einem Neustart ist sie leer, dann geht es zurück zum Einfügen. */
export const setReview = (next: Imported) => { review = next }
export const getReview = () => review

let shared: Promise<string> | undefined
/** Das iPhone gibt die Zwischenablage nur direkt nach einem Tippen frei, deshalb liest schon der Knopf in „Rezepte“. */
export function startPaste() { shared = navigator.clipboard?.readText() ?? Promise.reject(new Error('Kein Zugriff')); shared.catch(() => {}) }
export const hasPaste = () => !!shared
export function takePaste() { const text = shared; shared = undefined; return text }
