import { Check, CircleAlert, Minus, Plus, X } from 'lucide-react'
import {
  createContext, use, useEffect, useId, useRef, useState, useSyncExternalStore,
  type ComponentProps, type CSSProperties, type FormEvent, type ReactNode,
} from 'react'
import { inputText, MEAL_NAME, MEALS, parseNumber, portions } from './format'
import { useImage } from './live'
import type { Meal, Recipe } from './data/types'

// ---------- Hinweis unten am Bildschirm ----------

interface Toast { id: number; text: string; undo?: () => Promise<unknown>; error?: boolean }
let toast: Toast | undefined
let toastTimer = 0
const toastListeners = new Set<() => void>()

function setToast(next: Toast | undefined) {
  toast = next
  clearTimeout(toastTimer)
  if (next) toastTimer = window.setTimeout(() => setToast(undefined), 5000)
  toastListeners.forEach((listener) => listener())
}
export const notify = (text: string, undo?: Toast['undo']) => setToast({ id: Date.now(), text, undo })
export const notifyError = (text: string) => setToast({ id: Date.now(), text, error: true })

export function ToastArea() {
  const current = useSyncExternalStore(
    (listener) => { toastListeners.add(listener); return () => toastListeners.delete(listener) }, () => toast)
  const area = useRef<HTMLDivElement>(null)
  // Als Popover liegt der Hinweis auch über einem geöffneten Eingabeblatt.
  useEffect(() => {
    if (area.current?.matches(':popover-open')) area.current.hidePopover()
    if (current) area.current?.showPopover()
  }, [current])
  return (
    <div className="hinweis-platz" role="status" popover="manual" ref={area}>
      {current && (
        <div className="hinweis" key={current.id}>
          {current.error ? <CircleAlert className="rot" /> : <Check className="gruen" />}
          <span>{current.text}</span>
          {current.undo && (
            <button className="knopf knopf--text" onClick={() => { void current.undo!(); setToast(undefined) }}>Rückgängig</button>
          )}
        </div>
      )}
    </div>
  )
}

// ---------- Eingabeblatt ----------

const CloseContext = createContext<(after?: () => void) => void>(() => {})
export const useCloseSheet = () => use(CloseContext)

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const closing = useRef(false)
  const drag = useRef<number | null>(null)
  const heading = useId()

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    const first = element.querySelector<HTMLElement>('[data-fokus]')
    ;(first ?? element).focus()
    // Die iPhone-Tastatur verdeckt sonst den unteren Teil des Blatts.
    const viewport = window.visualViewport
    const fit = () => {
      if (!viewport) return
      element.style.setProperty('--tastatur', `${Math.max(0, innerHeight - viewport.height - viewport.offsetTop)}px`)
      element.style.setProperty('--sichtbar', `${viewport.height}px`)
    }
    fit()
    viewport?.addEventListener('resize', fit)
    viewport?.addEventListener('scroll', fit)
    return () => {
      viewport?.removeEventListener('resize', fit)
      viewport?.removeEventListener('scroll', fit)
      element.close()
    }
  }, [])

  function close(after?: () => void) {
    if (closing.current) return
    closing.current = true
    const element = dialog.current!
    element.style.transform = ''
    element.classList.add('blatt--zu')
    const wait = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200
    setTimeout(() => { onClose(); after?.() }, wait)
  }

  return (
    <dialog
      ref={dialog} className="blatt" aria-labelledby={heading} tabIndex={-1}
      onCancel={(event) => { event.preventDefault(); close() }}
      onClick={(event) => { if (event.target === dialog.current) close() }}
    >
      <div className="blatt-inhalt">
        <header
          onTouchStart={(event) => { drag.current = event.touches[0].clientY }}
          onTouchMove={(event) => {
            const distance = Math.max(0, event.touches[0].clientY - (drag.current ?? 0))
            dialog.current!.style.transform = `translateY(${distance}px)`
          }}
          onTouchEnd={(event) => {
            if (event.changedTouches[0].clientY - (drag.current ?? 0) > 90) close()
            else dialog.current!.style.transform = ''
          }}
        >
          <h2 className="abschnitt" id={heading}>{title}</h2>
          <RoundButton label="Schließen" onClick={() => close()}><X /></RoundButton>
        </header>
        <CloseContext value={close}>{children}</CloseContext>
      </div>
    </dialog>
  )
}

// ---------- Bedienelemente ----------

export const RoundButton = ({ label, className = '', ...props }: ComponentProps<'button'> & { label: string }) =>
  <button type="button" aria-label={label} className={`rundknopf ${className}`} {...props} />

interface FieldProps extends Omit<ComponentProps<'input'>, 'onChange' | 'value'> {
  label: string
  value: string
  onChange: (value: string) => void
  unit?: string
  error?: string
  decimal?: boolean
}
export function Field({ label, value, onChange, unit, error, decimal, ...props }: FieldProps) {
  const id = useId()
  return (
    <div className={`feld ${error ? 'feld--fehler' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="kasten">
        <input
          id={id} value={value} onChange={(event) => onChange(event.target.value)} autoComplete="off"
          inputMode={decimal ? 'decimal' : undefined} aria-invalid={!!error} aria-describedby={error ? `${id}-fehler` : undefined}
          {...props}
        />
        {unit && <span className="leise">{unit}</span>}
      </div>
      {error && <span className="meldung" id={`${id}-fehler`}><CircleAlert size={18} />{error}</span>}
    </div>
  )
}

export function Choice<T extends string>({ label, options, value, onChange }: {
  label: string; options: [T, string][]; value: T; onChange: (value: T) => void
}) {
  return (
    <div className="auswahl" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button type="button" key={key} aria-pressed={key === value} onClick={() => onChange(key)}>{text}</button>
      ))}
    </div>
  )
}

export function MealChoice({ value, onChange }: { value: Meal; onChange: (meal: Meal) => void }) {
  return (
    <div className="mahlzeitwahl" role="group" aria-label="Mahlzeit">
      {MEALS.map((meal) => (
        <button type="button" key={meal} aria-pressed={meal === value} onClick={() => onChange(meal)}>{MEAL_NAME[meal]}</button>
      ))}
    </div>
  )
}

export function Portions({ value, onChange, step = 1 }: { value: number; onChange: (value: number) => void; step?: number }) {
  return (
    <div className="portionen">
      <button type="button" aria-label="Weniger" disabled={value <= step} onClick={() => onChange(value - step)}><Minus /></button>
      <output>{portions(value)}</output>
      <button type="button" aria-label="Mehr" disabled={value >= 50} onClick={() => onChange(value + step)}><Plus /></button>
    </div>
  )
}

export const Bar = ({ part, label, thin }: { part: number; label: string; thin?: boolean }) => (
  <div className={`balken ${thin ? 'balken--duenn' : ''}`} role="img" aria-label={label}>
    <i style={{ width: `${Math.min(100, Math.max(0, part * 100))}%` }} />
  </div>
)

export const Warning = ({ children }: { children: ReactNode }) =>
  <span className="marke marke--warnung"><CircleAlert size={18} />{children}</span>

/** Foto eines Rezepts, ohne Foto der Anfangsbuchstabe. */
export function Photo({ recipe, className = '', style, grows }: {
  recipe: Pick<Recipe, 'id' | 'title' | 'imageId'>; className?: string; style?: CSSProperties; grows?: boolean
}) {
  const url = useImage(recipe.imageId)
  const shared = { className: `foto ${className}`, style, 'data-photo': grows ? recipe.id : undefined }
  if (url) return <img {...shared} src={url} alt="" />
  return <div {...shared} aria-hidden="true">{!recipe.imageId && <span>{recipe.title.trim().charAt(0).toUpperCase()}</span>}</div>
}

/** Verarbeitet ein Formular und sperrt es, bis das Speichern fertig ist. Doppeltes Tippen speichert so nur einmal. */
export function useSubmit(action: () => Promise<unknown>) {
  const [busy, setBusy] = useState(false)
  async function submit(event?: FormEvent) {
    event?.preventDefault()
    if (busy) return
    setBusy(true)
    try { await action() } finally { setBusy(false) }
  }
  return [busy, submit] as const
}

/** Liest ein Zahlenfeld. Leer ist erlaubt und heißt unbekannt. */
export function checkNumber(text: string, { min = 0, max = 10000 } = {}): { value?: number; error?: string } {
  if (!text.trim()) return {}
  const value = parseNumber(text)
  if (value === undefined) return { error: 'Gib eine Zahl ein, zum Beispiel 12,5.' }
  if (value < min || value > max) return { error: `Gib einen Wert zwischen ${inputText(min)} und ${max.toLocaleString('de-DE')} ein.` }
  return { value }
}
