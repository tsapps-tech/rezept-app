import { Camera, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { recipePerServing } from '../data/nutrition'
import { newRecipe, remove, save, type Change } from '../data/store'
import type { Image, Recipe } from '../data/types'
import { grams, inputText, kcalText, roughText } from '../format'
import { useImage, useLibrary } from '../live'
import { readPhoto } from '../photo'
import { back, go } from '../router'
import { checkNumber, Choice, Field, notify, notifyError, Portions, RoundButton, Sheet, useCloseSheet, useSubmit, Warning } from '../ui'
import { gap, IngredientEditor, linkAll, StepEditor, useBls } from './IngredientEditor'
import { NutrientFields, readForm, toForm } from './NutrientFields'

export function RecipeEdit({ id }: { id?: string }) {
  const { byId } = useLibrary()
  const [recipe] = useState<Recipe | undefined>(() => (id ? byId.get(id) : newRecipe()))
  useEffect(() => { if (!recipe) go('rezepte', { replace: true }) }, [recipe])
  return recipe ? <RecipeEditor recipe={recipe} isNew={!id} /> : null
}

const MISSING = { servings: 'Portionen', ingredients: 'Zutaten', steps: 'Zubereitung' }

/** Bearbeitet auch noch nicht gespeicherte Rezepte, etwa einen Import. missing nennt, was die Quelle nicht hergab. */
export function RecipeEditor({ recipe, isNew, missing = [] }: { recipe: Recipe; isNew: boolean; missing?: (keyof typeof MISSING)[] }) {
  const library = useLibrary()
  const bls = useBls()
  const [ingredients, setIngredients] = useState(recipe.ingredients)
  const [foods, setFoods] = useState(library.foods)
  const [steps, setSteps] = useState(recipe.steps)
  // Ohne Angabe aus einer Quelle rechnet die App. Eingetragene Werte älterer Rezepte bleiben, bis der Nutzer umschaltet.
  const [from, setFrom] = useState(recipe.nutritionFrom === 'source' && !recipe.statedPerServing ? 'ingredients' : recipe.nutritionFrom)
  const [discard, setDiscard] = useState(false)
  // Bei gespeicherten Rezepten nicht: Dort hat der Nutzer eine Zutat vielleicht absichtlich offen gelassen.
  const linkOnOpen = isNew || recipe.status === 'draft'
  useEffect(() => {
    if (!linkOnOpen || bls === undefined) return
    const result = linkAll(ingredients, foods, library.recipes, bls)
    setIngredients(result.linked)
    setFoods(result.foods)
  }, [bls])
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
      ...recipe, title: title.trim(), status: 'ready', servings, ingredients, nutritionFrom: from,
      steps: steps.map((step) => ({ ...step, text: step.text.trim() })).filter((step) => step.text), note: note.trim() || undefined,
      prepMinutes: prepCheck.value && Math.round(prepCheck.value), cookMinutes: cookCheck.value && Math.round(cookCheck.value),
      imageId: photo === null ? undefined : photo?.image.id ?? recipe.imageId,
      statedPerServing: Object.keys(nutrients).length ? nutrients : undefined,
    }
    const used = new Set(ingredients.map((ingredient) => ingredient.foodId))
    const newFoods = [...foods.values()].filter((food) => used.has(food.id) && library.foods.get(food.id) !== food)
    await save(
      ...(photo ? [['images', photo.image] as Change] : []),
      ...newFoods.map((food): Change => ['foods', food]),
      ['recipes', changed],
    )
    notify(isNew ? 'Rezept gespeichert' : 'Änderungen gespeichert')
    if (isNew) go(`rezept/${recipe.id}`, { replace: true })
    else back(`rezept/${recipe.id}`)
  })
  const [removing, takeOut] = useSubmit(async () => {
    const undo = await remove(['recipes', recipe])
    notify('Rezept gelöscht', undo)
    go('rezepte')
  })

  const draft: Recipe = { ...recipe, servings, ingredients, nutritionFrom: 'ingredients' }
  const sums = recipePerServing(draft, foods)
  const gaps = ingredients.filter((ingredient) => gap(ingredient, foods))
  const leave = () => back(isNew ? 'rezepte' : `rezept/${recipe.id}`)
  const changed = photo !== undefined || title !== recipe.title || note !== (recipe.note ?? '') || servings !== recipe.servings
    || prep !== inputText(recipe.prepMinutes) || cook !== inputText(recipe.cookMinutes)
    || JSON.stringify([ingredients, steps]) !== JSON.stringify([recipe.ingredients, recipe.steps])

  return (
    <>
    <form onSubmit={submit}>
      <header className="kopf">
        <div className="zwischen mittig">
          <h1 className="titel">{isNew ? 'Neues Rezept' : 'Rezept bearbeiten'}</h1>
          <RoundButton label="Schließen" onClick={() => (changed ? setDiscard(true) : leave())}><X /></RoundButton>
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
          {missing.length > 0 && <div><Warning>Nicht gefunden: {missing.map((key) => MISSING[key]).join(', ')}</Warning></div>}
          <Field label="Name" placeholder="Zum Beispiel Linsensuppe" value={title} onChange={setTitle} maxLength={120} />
          <div className="feld"><span>Ergibt</span><Portions value={servings} onChange={setServings} /></div>
          <div className="zwei">
            <Field label="Vorbereitung" unit="Min." decimal value={prep} onChange={setPrep} error={prepCheck.error} />
            <Field label="Kochzeit" unit="Min." decimal value={cook} onChange={setCook} error={cookCheck.error} />
          </div>
        </section>
        <section className="stapel">
          <h2 className="abschnitt">Zutaten</h2>
          <IngredientEditor list={ingredients} foods={foods} bls={bls} onChange={(list, next) => { setIngredients(list); setFoods(next) }} />
        </section>
        <section className="stapel">
          <h2 className="abschnitt">Zubereitung</h2>
          <StepEditor steps={steps} onChange={setSteps} />
        </section>
        <section className="stapel">
          <div className="feld"><label htmlFor="notiz">Notiz</label><textarea id="notiz" rows={4} value={note} onChange={(event) => setNote(event.target.value)} /></div>
        </section>
        <section className="stapel">
          <h2 className="abschnitt">Nährwerte pro Portion</h2>
          <Choice label="Woher die Nährwerte kommen" value={from} options={[['ingredients', 'Aus Zutaten'], ['source', 'Selbst eintragen']]} onChange={setFrom} />
          {from === 'source' ? <NutrientFields form={form} onChange={setForm} /> : !ingredients.length ? <p className="leise">Sobald du Zutaten einträgst, rechnet die App die Nährwerte aus.</p> : <>
            <p className="zahl">{kcalText(sums)}</p>
            <p className="leise">{roughText(sums.protein, grams)} Eiweiß, {roughText(sums.carbs, grams)} Kohlenhydrate, {roughText(sums.fat, grams)} Fett</p>
            {gaps.length > 0 && <p className="leise">Noch nicht eingerechnet: {gaps.map((ingredient) => ingredient.name).join(', ')}. Tippe oben auf die Zutat, um sie zu ergänzen.</p>}
          </>}
        </section>
        {!isNew && <button type="button" className="knopf knopf--loeschen" disabled={removing} onClick={() => void takeOut()}>Rezept löschen</button>}
      </div>
      <div className="fussleiste"><button className="knopf" disabled={busy || !valid}>Rezept speichern</button></div>
    </form>
    {discard && <Sheet title="Ohne Speichern schließen?" onClose={() => setDiscard(false)}><Discard onLeave={leave} /></Sheet>}
    </>
  )
}

function Discard({ onLeave }: { onLeave: () => void }) {
  const close = useCloseSheet()
  return (
    <div className="stapel">
      <p>Was du gerade geändert hast, geht dabei verloren.</p>
      <button type="button" className="knopf" onClick={() => close()}>Weiter bearbeiten</button>
      <button type="button" className="knopf knopf--loeschen" onClick={() => close(onLeave)}>Änderungen verwerfen</button>
    </div>
  )
}
