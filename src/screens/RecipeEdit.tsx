import { Camera, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { newRecipe, remove, save } from '../data/store'
import type { Image, Recipe } from '../data/types'
import { inputText } from '../format'
import { useImage, useLibrary } from '../live'
import { readPhoto } from '../photo'
import { back, go } from '../router'
import { checkNumber, Field, notify, notifyError, Portions, RoundButton, useSubmit } from '../ui'
import { NutrientFields, readForm, toForm } from './NutrientFields'

export function RecipeEdit({ id }: { id?: string }) {
  const { byId } = useLibrary()
  const [recipe] = useState<Recipe | undefined>(() => (id ? byId.get(id) : newRecipe()))
  useEffect(() => { if (!recipe) go('rezepte', { replace: true }) }, [recipe])
  return recipe ? <EditForm recipe={recipe} isNew={!id} /> : null
}

function EditForm({ recipe, isNew }: { recipe: Recipe; isNew: boolean }) {
  const [title, setTitle] = useState(recipe.title)
  const [servings, setServings] = useState(recipe.servings)
  const [prep, setPrep] = useState(inputText(recipe.prepMinutes))
  const [cook, setCook] = useState(inputText(recipe.cookMinutes))
  const [note, setNote] = useState(recipe.note ?? '')
  const [form, setForm] = useState(() => {
    const values = recipe.statedPerServing ?? {}
    return toForm(values, Object.values(values).some((value) => value?.quality === 'estimated'))
  })
  const [photo, setPhoto] = useState<{ image: Image; url: string } | null>()
  const [reading, setReading] = useState(false)
  const oldUrl = useImage(recipe.imageId)
  const url = photo === null ? undefined : photo?.url ?? oldUrl
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url) }, [photo])

  async function choose(file: File | undefined) {
    if (!file) return
    setReading(true)
    try {
      const image = await readPhoto(file)
      setPhoto({ image, url: URL.createObjectURL(new Blob([image.data], { type: image.mime })) })
    } catch {
      notifyError('Dieses Bild lässt sich nicht öffnen. Nimm bitte ein anderes.')
    } finally {
      setReading(false)
    }
  }

  const minutes = { max: 6000 }
  const [prepCheck, cookCheck] = [checkNumber(prep, minutes), checkNumber(cook, minutes)]
  const nutrients = readForm(form)
  const valid = title.trim() && !prepCheck.error && !cookCheck.error && nutrients && !reading

  const [busy, submit] = useSubmit(async () => {
    if (!valid) return
    const changed: Recipe = {
      ...recipe, title: title.trim(), servings, note: note.trim() || undefined,
      prepMinutes: prepCheck.value && Math.round(prepCheck.value), cookMinutes: cookCheck.value && Math.round(cookCheck.value),
      imageId: photo === null ? undefined : photo?.image.id ?? recipe.imageId,
      statedPerServing: Object.keys(nutrients).length ? nutrients : undefined,
    }
    if (photo) await save(['images', photo.image], ['recipes', changed])
    else await save(['recipes', changed])
    notify(isNew ? 'Rezept gespeichert' : 'Änderungen gespeichert')
    if (isNew) go(`rezept/${recipe.id}`, { replace: true })
    else back(`rezept/${recipe.id}`)
  })
  const [removing, takeOut] = useSubmit(async () => {
    const undo = await remove(['recipes', recipe])
    notify('Rezept gelöscht', undo)
    go('rezepte')
  })

  return (
    <form onSubmit={submit}>
      <header className="kopf">
        <div className="zwischen mittig">
          <h1 className="titel">{isNew ? 'Neues Rezept' : 'Rezept bearbeiten'}</h1>
          <RoundButton label="Schließen" onClick={() => back(isNew ? 'rezepte' : `rezept/${recipe.id}`)}><X /></RoundButton>
        </div>
        <label className={`fotowahl ${url ? 'fotowahl--voll' : ''}`}>
          {url && <img src={url} alt="Gewähltes Foto" />}
          <span><Camera />{reading ? 'Foto wird geladen …' : url ? 'Foto ändern' : 'Foto hinzufügen'}</span>
          <input type="file" accept="image/*" disabled={reading} onChange={(event) => { void choose(event.target.files?.[0]); event.target.value = '' }} />
        </label>
        {url && <button type="button" className="knopf knopf--text" onClick={() => setPhoto(null)}>Foto entfernen</button>}
      </header>
      <div className="inhalt">
        <section className="stapel ohne-linie">
          <Field label="Name" placeholder="Zum Beispiel Linsensuppe" value={title} onChange={setTitle} maxLength={120} />
          <div className="feld"><span>Ergibt</span><Portions value={servings} onChange={setServings} /></div>
          <div className="zwei">
            <Field label="Vorbereitung" unit="Min." decimal value={prep} onChange={setPrep} error={prepCheck.error} />
            <Field label="Kochzeit" unit="Min." decimal value={cook} onChange={setCook} error={cookCheck.error} />
          </div>
          <div className="feld"><label htmlFor="notiz">Notiz</label><textarea id="notiz" rows={4} value={note} onChange={(event) => setNote(event.target.value)} /></div>
        </section>
        <section className="stapel">
          <h2 className="abschnitt">Nährwerte pro Portion</h2>
          <NutrientFields form={form} onChange={setForm} />
        </section>
        {!isNew && <button type="button" className="knopf knopf--loeschen" disabled={removing} onClick={() => void takeOut()}>Rezept löschen</button>}
      </div>
      <div className="fussleiste"><button className="knopf" disabled={busy || !valid}>Rezept speichern</button></div>
    </form>
  )
}
