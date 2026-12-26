import { useSyncExternalStore, type ComponentProps } from 'react'
import { flushSync } from 'react-dom'

/**
 * Kleiner Router über den Teil der Adresse nach „#“. GitHub Pages kennt nur eine Seite,
 * andere Adressen würden dort beim Neuladen einen Fehler zeigen.
 */
const read = () => location.hash.replace(/^#\/?/, '') || 'heute'
const depth = (): number => history.state?.depth ?? 0

let path = read()
const listeners = new Set<() => void>()
const scrolls = new Map<number, number>()
history.scrollRestoration = 'manual'

export const usePath = () => useSyncExternalStore(
  (listener) => { listeners.add(listener); return () => listeners.delete(listener) },
  () => path,
)

/** Das Foto dieses Rezepts wächst beim Öffnen aus der Karte und schrumpft beim Schließen zurück. */
function markPhoto(id: string | undefined) {
  const photo = id && document.querySelector<HTMLElement>(`[data-photo="${CSS.escape(id)}"]`)
  if (photo) photo.style.viewTransitionName = 'foto'
  return photo || undefined
}

function restoreScroll(target: number, tries = 20) {
  scrollTo(0, target)
  // Inhalte kommen aus der Datenbank und können einen Moment später da sein.
  if (scrollY < target - 1 && tries > 0) requestAnimationFrame(() => restoreScroll(target, tries - 1))
}

function show(next: string, scroll: number, animate: boolean) {
  const recipeId = [path, next].map((p) => /^rezept\/([^/]+)$/.exec(p)?.[1]).find(Boolean)
  const update = () => {
    path = next
    flushSync(() => listeners.forEach((listener) => listener()))
    restoreScroll(scroll)
  }
  if (!animate || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return update()
  markPhoto(recipeId)
  let photo: HTMLElement | undefined
  const transition = document.startViewTransition(() => {
    update()
    photo = markPhoto(recipeId)
  })
  transition.ready.catch(() => {}) // wird übersprungen, wenn schon der nächste Wechsel beginnt
  void transition.finished.finally(() => { if (photo) photo.style.viewTransitionName = '' })
}

export function go(next: string, { replace = false } = {}) {
  if (next === path) return
  if (replace) {
    history.replaceState(history.state, '', `#/${next}`)
    show(next, scrollY, false)
  } else {
    scrolls.set(depth(), scrollY)
    history.pushState({ depth: depth() + 1 }, '', `#/${next}`)
    show(next, 0, true)
  }
}

/** Zurück zur vorigen Ansicht. Wurde die App direkt hier geöffnet, geht es zur Ersatzansicht. */
export function back(fallback = 'heute') {
  if (depth() > 0) history.back()
  else go(fallback, { replace: true })
}

addEventListener('popstate', (event) => {
  // Bei der Wischgeste zeigt Safari schon eine eigene Bewegung.
  if (read() !== path) show(read(), (history.state && scrolls.get(depth())) ?? 0, !event.hasUAVisualTransition)
})

export function Link({ to, onClick, ...props }: ComponentProps<'a'> & { to: string }) {
  return (
    <a
      {...props}
      href={`#/${to}`}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return
        event.preventDefault()
        go(to)
      }}
    />
  )
}
