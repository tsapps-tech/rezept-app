import { ChevronRight, ClipboardPaste, Image as ImageIcon, Link2, Pencil, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { newRecipe, save } from '../data/store'
import type { Id, Recipe } from '../data/types'
import { dateLong } from '../format'
import { appendText, cleanScan, embedAddress, importText, isInstagram, onlyLink, type Imported } from '../import'
import { EMPTY, getReview, hasPaste, loadDraft, setReview, storeDraft, takePaste, type TextDraft } from '../import/draft'
import { canLoad, loadImage, loadRecipe } from '../import/load'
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
  const [failed, setFailed] = useState(false)
  const [embedHeight, setEmbedHeight] = useState(640)
  // Wer beim Laden weiterblättert, soll danach nicht im Editor landen.
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const [draft, setDraft] = useState<TextDraft>(() => {
    const stored = loadDraft()
    // Ist aus dem Text schon ein Rezept geworden, beginnt der Import wieder leer.
    return recipes.some((recipe) => recipe.source.originalText === stored.text.trim()) ? EMPTY : stored
  })
  useEffect(() => storeDraft(draft), [draft])

  const link = onlyLink(draft.text)
  const result = draft.text.trim() && !link ? importText(draft.text, draft.fromImage ? 'image' : 'text') : undefined
  const embed = embedAddress(link ?? result?.recipe.source.url)
  const add = (text: string, fromImage = false) =>
    setDraft((old) => ({ text: appendText(old.text, text), fromImage: old.fromImage || fromImage }))

  // Instagram meldet die Höhe des eingebetteten Beitrags selbst.
  useEffect(() => {
    const listen = ({ origin, data }: MessageEvent) => {
      if (origin !== 'https://www.instagram.com') return
      try {
        const message = typeof data === 'string' ? JSON.parse(data) : data
        const height = Number(message?.type === 'MEASURE' && message.details?.height)
        if (height > 200) setEmbedHeight(Math.min(height, 6000))
      } catch { /* andere Nachricht */ }
    }
    addEventListener('message', listen)
    return () => removeEventListener('message', listen)
  }, [])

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
      text = await (takePaste() ?? navigator.clipboard.readText())
    } catch {
      field.current?.focus()
      return notifyError('Das iPhone hat das Einfügen nicht erlaubt. Halte das Textfeld gedrückt und tippe auf „Einsetzen“.')
    }
    if (!text.trim()) return notifyError('In der Zwischenablage ist kein Text. Kopiere zuerst ein Rezept.')
    const pasted = onlyLink(text)
    if (!pasted) return add(text)
    // Ein neuer Link beginnt ein neues Rezept. Nur zu Text ohne Link kommt er dazu.
    if (draft.text && !/https?:\/\//i.test(draft.text)) return add(pasted)
    setDraft({ text: pasted, fromImage: false })
    if (canLoad(pasted)) await loadPage(pasted)
  })

  async function loadPage(url: string) {
    setFailed(false)
    setReading('Rezept wird geladen …')
    try {
      const page = await loadRecipe(url)
      if (page.missing.includes('ingredients')) return setFailed(true)
      if (page.image) {
        try {
          const image = await readPhoto(await loadImage(page.image))
          await save(['images', image])
          page.recipe.imageId = image.id
        } catch { /* Ohne Foto geht es auch, im Editor lässt sich eines wählen. */ }
      }
      storeDraft(EMPTY)
      if (mounted.current) review(page)
    } catch {
      setFailed(true)
    } finally {
      setReading(undefined)
    }
  }

  // Kommt man über den Knopf in „Rezepte“, ist das Einfügen schon unterwegs.
  const started = useRef(false)
  useEffect(() => {
    if (started.current || !hasPaste()) return
    started.current = true
    void paste()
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

  const busy = pasting || !!reading

  return (
    <>
      <header className="kopf">
        <div className="zwischen mittig">
          <h1 className="titel">{target ? 'Rezept ergänzen' : 'Neues Rezept'}</h1>
          <RoundButton label="Schließen" onClick={() => back(id ? `rezept/${id}` : 'rezepte')}><X /></RoundButton>
        </div>
        {!link && <button className={`knopf ${draft.text ? 'knopf--zweit' : ''}`} disabled={busy} onClick={() => void paste()}>
          <ClipboardPaste />{draft.text ? 'Weiteren Text einfügen' : 'Link oder Text einfügen'}
        </button>}
      </header>
      <div className="inhalt">
        <section className="stapel eng ohne-linie">
          <div className="feld">
            <label htmlFor="rezepttext">{link ? 'Link' : 'Link oder Rezepttext'}</label>
            <textarea
              id="rezepttext" ref={field} rows={link ? 2 : draft.text ? 9 : 4} value={draft.text}
              placeholder="Link von Instagram oder einer Rezeptseite, oder der Text eines Rezepts"
              onChange={(event) => { setFailed(false); setDraft({ ...draft, text: event.target.value }) }}
            />
          </div>
          {reading && !link && <p role="status">{reading}</p>}
          {draft.text && !reading && <button className="knopf knopf--text" onClick={() => { setFailed(false); setDraft(EMPTY) }}>{link ? 'Link entfernen' : 'Text leeren'}</button>}
          {result && <div className="stapel eng" role="status">
            <h2 className="karten-titel">{result.recipe.title || 'Noch kein Name erkannt'}</h2>
            <p>{count(result.recipe.ingredients.length, 'Zutat', 'Zutaten')} und {count(result.recipe.steps.length, 'Schritt', 'Schritte')} erkannt.</p>
            {result.missing.includes('ingredients') && <Warning>Keine Zutaten gefunden</Warning>}
            {draft.fromImage && <p className="leise">Bei Fotos wird manchmal ein Zeichen falsch gelesen. Vergleiche vor allem die Mengen.</p>}
          </div>}
          {link && canLoad(link) && !failed && <p className="leise">Der kostenlose Dienst cors.dev holt die Seite für die App. Er erfährt nur ihre Adresse.</p>}
          {link && !reading && (embed || failed || !canLoad(link)) && <div className="stapel eng" role="status">
            {embed ? <>
              <h2 className="karten-titel">Jetzt den Text kopieren</h2>
              <p>Halte unten im Beitrag den Rezepttext gedrückt, ziehe die Markierung über alles und tippe auf „Kopieren“. Dann tippe auf „Kopierten Text einfügen“.</p>
            </> : <>
              <h2 className="karten-titel">Hier wurde kein Rezept gefunden</h2>
              <p>Manche Seiten lassen sich nicht auslesen. Öffne die Seite, kopiere den Rezepttext und füge ihn hier ein. Der Link bleibt erhalten.</p>
            </>}
          </div>}
          {embed && (link || result?.missing.includes('ingredients')) &&
            <iframe className="beitrag" style={{ height: embedHeight }} src={embed} title="Beitrag bei Instagram" />}
          {link && !reading && <>
            {(embed || failed || !canLoad(link)) && <a className="knopf knopf--zweit" href={link} target="_blank" rel="noopener noreferrer">{isInstagram(link) ? 'Bei Instagram öffnen' : 'Seite öffnen'}</a>}
            {!target && <button className="knopf knopf--text" disabled={saving} onClick={() => void keepLink()}><Link2 size={20} />Nur den Link merken</button>}
          </>}
        </section>
        <section className="wege">
          <h2 className="abschnitt">Andere Wege</h2>
          <label className="weg">
            <Way icon={ImageIcon} title="Bilder">Bildschirmfotos oder Kochbuchseiten, auch mehrere, der Text wird auf dem Gerät erkannt</Way>
            <input type="file" accept="image/*" multiple disabled={busy} onChange={(event) => { void readImages([...event.target.files ?? []]); event.target.value = '' }} />
          </label>
          {!target && <Link to="rezept-neu" className="weg"><Way icon={Pencil} title="Selbst schreiben">Mit leerem Rezept beginnen</Way></Link>}
        </section>
      </div>
      {link ? <div className="fussleiste">
        {canLoad(link) && !failed
          ? <button className="knopf" disabled={busy} onClick={() => void loadPage(link)}>{reading ?? 'Rezept laden'}</button>
          : <button className="knopf" disabled={busy} onClick={() => void paste()}><ClipboardPaste />Kopierten Text einfügen</button>}
      </div> : result && <div className="fussleiste"><button className="knopf" disabled={busy} onClick={() => review(result)}>Rezept prüfen</button></div>}
    </>
  )
}

/** Vor dem Speichern sieht der Nutzer jedes importierte Rezept im normalen Editor. */
export function ImportReview() {
  const [imported] = useState(getReview)
  useEffect(() => { if (!imported) go('rezept-import', { replace: true }) }, [imported])
  return imported ? <RecipeEditor recipe={imported.recipe} missing={imported.missing} isNew /> : null
}
