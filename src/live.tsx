import { liveQuery } from 'dexie'
import { createContext, use, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { toDay } from './data/days'
import { allFoods, allRecipes, db } from './data/store'
import type { Food, Id, Recipe } from './data/types'

/** Liest aus der Datenbank und aktualisiert die Ansicht bei jeder Änderung. undefined heißt: lädt noch. */
export function useLive<T>(query: () => Promise<T>, deps: unknown[]): T | undefined {
  const key = JSON.stringify(deps)
  const [result, setResult] = useState<{ key: string; value: T }>()
  const [error, setError] = useState<unknown>()
  useEffect(() => {
    const subscription = liveQuery(query).subscribe({ next: (value) => setResult({ key, value }), error: setError })
    return () => subscription.unsubscribe()
    // Die Abfrage hängt nur von den Werten in deps ab.
  }, [key])
  if (error) throw error
  return result?.key === key ? result.value : undefined
}

// Der Tag wechselt auch, während die App im Hintergrund geöffnet bleibt.
const subscribeDay = (listener: () => void) => {
  const timer = setInterval(listener, 30_000)
  document.addEventListener('visibilitychange', listener)
  return () => { clearInterval(timer); document.removeEventListener('visibilitychange', listener) }
}
export const useToday = () => useSyncExternalStore(subscribeDay, () => toDay(new Date()))

interface Library { recipes: Recipe[]; byId: Map<Id, Recipe>; foods: Map<Id, Food> }
const LibraryContext = createContext<Library | null>(null)

/** Rezepte und Lebensmittel bleiben im Speicher, damit Ansichten ohne Ladepause wechseln. Fotos nicht. */
export function LibraryProvider({ children }: { children: ReactNode }) {
  const library = useLive(async (): Promise<Library> => {
    const [recipes, foods] = await Promise.all([allRecipes(), allFoods()])
    return { recipes, foods, byId: new Map(recipes.map((recipe) => [recipe.id, recipe])) }
  }, [])
  return library && <LibraryContext value={library}>{children}</LibraryContext>
}
export const useLibrary = () => use(LibraryContext)!

const imageUrls = new Map<Id, string>()

/** Fotos ändern sich nie, deshalb reicht einmal Laden. */
export function useImage(id: Id | undefined): string | undefined {
  const [, setLoaded] = useState('')
  useEffect(() => {
    if (!id || imageUrls.has(id)) return
    let active = true
    void db.images.get(id).then((image) => {
      if (!image?.data.byteLength) return
      if (!imageUrls.has(id)) imageUrls.set(id, URL.createObjectURL(new Blob([image.data], { type: image.mime })))
      if (active) setLoaded(id)
    })
    return () => { active = false }
  }, [id])
  return id && imageUrls.get(id)
}
