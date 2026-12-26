import { ChevronRight, ClipboardPaste, Globe, Image as ImageIcon, Link2, Pencil, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { newRecipe, save } from '../data/store'
import type { Id, Recipe } from '../data/types'
import { dateLong } from '../format'
import { appendText, cleanScan, importPage, importText, isInstagram, onlyLink, type Imported } from '../import'
import { EMPTY, getReview, loadDraft, setReview, storeDraft, type TextDraft } from '../import/draft'
import { useLibrary, useToday } from '../live'
import { readPhoto } from '../photo'
import { back, go, Link } from '../router'
import { notify, notifyError, RoundButton, useSubmit, Warning } from '../ui'
import { RecipeEditor } from './RecipeEdit'

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`

function Way({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <>
      <span className="rundknopf"><Icon size={22} /></span>
      <span className="weg-text"><b>{title}</b><span className="leise">{children}</span></span>
      <ChevronRight size={20} />
    </>
  )
}

/** Neues Rezept aus Text, Bildschirmfoto oder Webseite. Mit id wird ein gemerkter Link ergänzt. */
export function Import({ id }: { id?: Id }) {
  const { byId, recipes } = useLibrary()
  const today = useToday()
  const target = id ? byId.get(id) : undefined
  const field = useRef<HTMLTextAreaElement>(null)
  const [reading, setReading] = useState<string>()
  const [draft, setDraft] = useState<TextDraft>(() => {
    const stored = loadDraft()
    // Ist aus dem Text schon ein Rezept geworden, beginnt der Import wieder leer.
    return recipes.some((recipe) => recipe.source.originalText === stored.text.trim()) ? EMPTY : stored
  })
  useEffect(() => storeDraft(draft), [draft])

  const link = onlyLink(draft.text)
  const result = draft.text.trim() && !link ? importText(draft.text, draft.fromImage ? 'image' : 'text') : undefined
  const add = (text: string, fromImage = false) =>
    setDraft((old) => ({ text: appendText(old.text, text), fromImage: old.fromImage || fromImage }))

  function review({ recipe, missing }: Imported) {
    const merged: Recipe = target ? {
      ...recipe, id: target.id, createdAt: target.createdAt, title: recipe.title || target.title,
      imageId: recipe.imageId ?? target.imageId, note: recipe.note ?? target.note,
      categoryIds: target.categoryIds, favorite: target.favorite,
      source: { ...recipe.source, kind: recipe.source.url ? recipe.source.kind : target.source.kind, url: recipe.source.url ?? target.source.url },
    } : recipe
    setReview({ recipe: merged, missing })
    go('rezept-pruefen', { replace: true })
  }

  const [pasting, paste] = useSubmit(async () => {
    let text = ''
    try {
      text = await navigator.clipboard.readText()
    } catch {
      field.current?.focus()
      return notifyError('Das iPhone hat das Einfügen nicht erlaubt. Halte das Textfeld gedrückt und tippe auf „Einsetzen“.')
    }
    if (!text.trim()) return notifyError('In der Zwischenablage ist kein Text. Kopiere zuerst ein Rezept.')
    const page = importPage(text)
    if (!page) return add(text)
    if (page.image) {
      try {
        const image = await readPhoto(new File([await (await fetch(page.image)).blob()], 'foto'))
        await save(['images', image])
        page.recipe.imageId = image.id
      } catch { /* Ohne Foto geht es auch, im Editor lässt sich eines wählen. */ }
    }
    review(page)
  })

  async function readImages(files: File[]) {
    try {
      const { readText } = await import('../ocr')
      for (const [i, file] of files.entries()) {
        const name = files.length > 1 ? `Bild ${i + 1} von ${files.length}` : 'Bild'
        setReading(`${name} wird gelesen …`)
        const text = await readText(file, (percent) => setReading(`${name} wird gelesen, ${percent} %`))
        if (text) add(cleanScan(text), true)
        else notifyError('Auf diesem Bild wurde kein Text gefunden.')
      }
    } catch {
      notifyError('Das Bild ließ sich nicht lesen. Beim ersten Mal braucht die Texterkennung Internet.')
    } finally {
      setReading(undefined)
    }
  }

  const [saving, keepLink] = useSubmit(async () => {
    if (!link) return
    const instagram = isInstagram(link)
    const recipe: Recipe = {
      ...newRecipe(), status: 'draft', nutritionFrom: 'ingredients',
      title: `${instagram ? 'Instagram-Rezept' : `Rezept von ${new URL(link).hostname.replace(/^www\./, '')}`} vom ${dateLong(today)}`,
      source: { kind: instagram ? 'instagram' : 'website', url: link, importedAt: new Date().toISOString() },
    }
    await save(['recipes', recipe])
    storeDraft(EMPTY)
    notify('Link gemerkt')
    go(`rezept/${recipe.id}`, { replace: true })
  })

  return (
    <>
      <header className="kopf">
        <div className="zwischen mittig">
          <h1 className="titel">{target ? 'Rezept ergänzen' : 'Neues Rezept'}</h1>
          <RoundButton label="Schließen" onClick={() => back(id ? `rezept/${id}` : 'rezepte')}><X /></RoundButton>
        </div>
        <button className={`knopf ${draft.text ? 'knopf--zweit' : ''}`} disabled={pasting || !!reading} onClick={() => void paste()}>
          <ClipboardPaste />{draft.text ? 'Weiteren Text einfügen' : 'Kopiertes Rezept einfügen'}
        </button>
      </header>
      <div className="inhalt">
        <section className="stapel eng ohne-linie">
          <div className="feld">
            <label htmlFor="rezepttext">Rezepttext</label>
            <textarea
              id="rezepttext" ref={field} rows={draft.text ? 9 : 4} value={draft.text}
              placeholder="Zum Beispiel aus einem Instagram-Beitrag, einer Nachricht oder E-Mail"
              onChange={(event) => setDraft({ ...draft, text: event.target.value })}
            />
          </div>
          {reading && <p role="status">{reading}</p>}
          {draft.text && !reading && <button className="knopf knopf--text" onClick={() => setDraft(EMPTY)}>Text leeren</button>}
          {result && <div className="stapel eng" role="status">
            <h2 className="karten-titel">{result.recipe.title || 'Noch kein Name erkannt'}</h2>
            <p>{count(result.recipe.ingredients.length, 'Zutat', 'Zutaten')} und {count(result.recipe.steps.length, 'Schritt', 'Schritte')} erkannt.</p>
            {result.missing.includes('ingredients') && <Warning>Keine Zutaten gefunden</Warning>}
            {draft.fromImage && <p className="leise">Bei Fotos wird manchmal ein Zeichen falsch gelesen. Vergleiche vor allem die Mengen.</p>}
          </div>}
          {link && <div className="stapel eng" role="status">
            <h2 className="karten-titel">Das ist nur ein Link</h2>
            <p>{isInstagram(link)
              ? 'Instagram gibt den Text eines Beitrags nicht an andere Apps weiter. Öffne den Beitrag, tippe auf „mehr“ und kopiere den Text oder mach ein Bildschirmfoto. Füge ihn dann hier dazu, der Link bleibt erhalten.'
              : 'Die App darf fremde Seiten nicht selbst öffnen. Öffne den Link in Safari und benutze dort den Kurzbefehl, oder kopiere den Rezepttext und füge ihn hier dazu.'}</p>
            <a className="knopf knopf--zweit" href={link} target="_blank" rel="noopener noreferrer">{isInstagram(link) ? 'Beitrag öffnen' : 'Seite öffnen'}</a>
            {!target && <button className="knopf knopf--text" disabled={saving} onClick={() => void keepLink()}><Link2 size={20} />Nur den Link merken</button>}
          </div>}
        </section>
        <section className="wege">
          <h2 className="abschnitt">Andere Wege</h2>
          <label className="weg">
            <Way icon={ImageIcon} title="Bildschirmfotos">Auch mehrere, der Text wird auf dem Gerät erkannt</Way>
            <input type="file" accept="image/*" multiple disabled={!!reading} onChange={(event) => { void readImages([...event.target.files ?? []]); event.target.value = '' }} />
          </label>
          <Link to="import-einrichten" className="weg"><Way icon={Globe} title="Instagram und Webseiten">Einmal einrichten, dann schneller kopieren</Way></Link>
          {!target && <Link to="rezept-neu" className="weg"><Way icon={Pencil} title="Selbst schreiben">Mit leerem Rezept beginnen</Way></Link>}
        </section>
      </div>
      {result && <div className="fussleiste"><button className="knopf" disabled={!!reading} onClick={() => review(result)}>Rezept prüfen</button></div>}
    </>
  )
}

/** Vor dem Speichern sieht der Nutzer jedes importierte Rezept im normalen Editor. */
export function ImportReview() {
  const [imported] = useState(getReview)
  useEffect(() => { if (!imported) go('rezept-import', { replace: true }) }, [imported])
  return imported ? <RecipeEditor recipe={imported.recipe} missing={imported.missing} isNew /> : null
}
