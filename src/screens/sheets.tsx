import { useState } from 'react'
import { Link } from '../router'
import { recipePerServing, scale } from '../data/nutrition'
import {
  addToPlan, allWeights, logQuick, logRecipe, openPlan, quickSnapshot, remove, save, saveGoal, saveWeight,
} from '../data/store'
import type { Day, DiaryEntry, Goal, Id, Meal, NutrientKey, PlanEntry, Recipe } from '../data/types'
import {
  dayName, inputText, kcalText, kilos, mealNow, NUTRIENT_NAME, parseNumber, TO_MEAL,
} from '../format'
import { useLibrary, useLive, useToday } from '../live'
import { checkNumber, Field, MealChoice, notify, Photo, Portions, Sheet, useCloseSheet, useSubmit } from '../ui'
import { emptyForm, NutrientFields, readForm, toForm } from './NutrientFields'

interface Props { onClose: () => void }

// ---------- Selbst eintragen ----------

interface QuickProps extends Props { day: Day; meal: Meal; name?: string; planEntryId?: Id; entry?: DiaryEntry }

export const QuickSheet = (props: QuickProps) =>
  <Sheet title={props.entry ? 'Eintrag ändern' : 'Selbst eintragen'} onClose={props.onClose}><QuickForm {...props} /></Sheet>

function QuickForm({ day, meal: startMeal, name: startName = '', planEntryId, entry }: QuickProps) {
  const close = useCloseSheet()
  const [name, setName] = useState(entry?.snapshot.name ?? startName)
  const [meal, setMeal] = useState(startMeal)
  const [form, setForm] = useState(() => {
    if (!entry) return emptyForm
    const sums = Object.entries(entry.snapshot.nutrients)
    return toForm(Object.fromEntries(sums.filter(([, sum]) => sum && !sum.missing)), sums.some(([, sum]) => sum?.estimated))
  })
  const nutrients = readForm(form)
  const [busy, submit] = useSubmit(async () => {
    if (!nutrients) return
    if (entry) {
      await save(['diary', { ...entry, meal, snapshot: quickSnapshot(name.trim(), nutrients) }])
      return close(() => notify('Geändert', () => save(['diary', entry])))
    }
    const undo = await logQuick(name.trim(), nutrients, { day, meal, planEntryId })
    close(() => notify(`Eingetragen ${TO_MEAL[meal]}`, undo))
  })
  return (
    <form className="stapel" onSubmit={submit}>
      <Field label="Was hast du gegessen?" placeholder="Zum Beispiel Apfel" data-fokus value={name} onChange={setName} maxLength={120} />
      <NutrientFields form={form} onChange={setForm} />
      <MealChoice value={meal} onChange={setMeal} />
      <button className="knopf" disabled={busy || !name.trim() || !nutrients}>{entry ? 'Speichern' : 'Eintragen'}</button>
      {entry && <DeleteEntry entry={entry} />}
    </form>
  )
}

function DeleteEntry({ entry }: { entry: DiaryEntry }) {
  const close = useCloseSheet()
  const [busy, submit] = useSubmit(async () => {
    const undo = await remove(['diary', entry])
    close(() => notify('Eintrag gelöscht', undo))
  })
  return <button type="button" className="knopf knopf--loeschen" disabled={busy} onClick={() => void submit()}>Löschen</button>
}

// ---------- Rezept oder früheren Eintrag eintragen und ändern ----------

export const RecipeLogSheet = (props: Props & { recipe: Recipe; day: Day; meal?: Meal; amount?: number; planEntryId?: Id }) =>
  <Sheet title={props.recipe.title} onClose={props.onClose}><RecipeLogForm {...props} /></Sheet>

function RecipeLogForm({ recipe, day, meal: startMeal, amount: startAmount = 1, planEntryId }: Parameters<typeof RecipeLogSheet>[0]) {
  const close = useCloseSheet()
  const today = useToday()
  const { foods } = useLibrary()
  const [amount, setAmount] = useState(startAmount)
  const planned = useLive(() => openPlan(day), [day])?.find((entry) => entry.recipeId === recipe.id)
  const [chosen, setMeal] = useState(startMeal)
  const meal = chosen ?? planned?.meal ?? mealNow()
  const [busy, submit] = useSubmit(async () => {
    const undo = await logRecipe(recipe, amount, { day, meal, planEntryId })
    close(() => notify(`Eingetragen ${TO_MEAL[meal]}`, undo))
  })
  return (
    <form className="stapel" onSubmit={submit}>
      <span className="leise">Für {dayName(day, today)}</span>
      <div className="zwischen mittig">
        <Portions value={amount} onChange={setAmount} step={0.5} />
        <span className="zahl">{kcalText(scale(recipePerServing(recipe, foods), amount))}</span>
      </div>
      <MealChoice value={meal} onChange={setMeal} />
      <button className="knopf" disabled={busy}>Eintragen</button>
    </form>
  )
}

export function EntrySheet({ entry, onClose }: Props & { entry: DiaryEntry }) {
  if (entry.kind === 'quick') return <QuickSheet entry={entry} day={entry.day} meal={entry.meal} onClose={onClose} />
  return <Sheet title={entry.snapshot.name} onClose={onClose}><EntryForm entry={entry} /></Sheet>
}

function EntryForm({ entry }: { entry: DiaryEntry }) {
  const close = useCloseSheet()
  const { byId } = useLibrary()
  const [amount, setAmount] = useState(entry.amount)
  const [meal, setMeal] = useState(entry.meal)
  const [busy, submit] = useSubmit(async () => {
    await save(['diary', { ...entry, amount, meal }])
    close(() => notify('Geändert', () => save(['diary', entry])))
  })
  return (
    <form className="stapel" onSubmit={submit}>
      <div className="zwischen mittig">
        <Portions value={amount} onChange={setAmount} step={0.5} />
        <span className="zahl">{kcalText(scale(entry.snapshot.nutrients, amount / entry.snapshot.per.amount))}</span>
      </div>
      <p className="leise">Die Nährwerte stammen vom Zeitpunkt des Eintrags. Spätere Änderungen am Rezept wirken hier nicht.</p>
      <MealChoice value={meal} onChange={setMeal} />
      <button className="knopf" disabled={busy}>Speichern</button>
      {entry.recipeId && byId.has(entry.recipeId) && <Link className="knopf knopf--zweit" to={`rezept/${entry.recipeId}`}>Rezept öffnen</Link>}
      <DeleteEntry entry={entry} />
    </form>
  )
}

// ---------- Plan ----------

export const PlanSheet = (props: Props & { day?: Day; recipe?: Recipe }) =>
  <Sheet title={props.recipe ? 'Einplanen' : 'Gericht wählen'} onClose={props.onClose}><PlanForm {...props} /></Sheet>

function PlanForm({ day: startDay, recipe: startRecipe }: { day?: Day; recipe?: Recipe }) {
  const close = useCloseSheet()
  const today = useToday()
  const { recipes } = useLibrary()
  const [day, setDay] = useState(startDay ?? today)
  const [meal, setMeal] = useState<Meal>('dinner')
  const [recipe, setRecipe] = useState(startRecipe)
  const [amount, setAmount] = useState(1)
  const [text, setText] = useState('')
  const hits = recipes.filter((r) => r.title.toLocaleLowerCase('de').includes(text.trim().toLocaleLowerCase('de')))
  const [busy, submit] = useSubmit(async () => {
    const what = recipe ? { recipeId: recipe.id, amount } : { text: text.trim(), amount: 1 }
    const undo = await addToPlan({ day, meal, ...what })
    close(() => notify(`Geplant für ${dayName(day, today)}`, undo))
  })
  return (
    <form className="stapel" onSubmit={submit}>
      {startDay ? <span className="leise">Für {dayName(day, today)}</span>
        : <Field label="Tag" type="date" value={day} min={today} required onChange={setDay} />}
      <MealChoice value={meal} onChange={setMeal} />
      {recipe ? (
        <>
          <div className="mahlzeit">
            <Photo recipe={recipe} />
            <div><h3 className="karten-titel">{recipe.title}</h3></div>
            {!startRecipe && <button type="button" className="knopf knopf--text" onClick={() => setRecipe(undefined)}>Ändern</button>}
          </div>
          <Portions value={amount} onChange={setAmount} step={0.5} />
        </>
      ) : (
        <>
          <Field
            label={recipes.length ? 'Rezept suchen oder etwas anderes eintippen' : 'Was gibt es?'}
            placeholder="Zum Beispiel Essen gehen" value={text} onChange={setText} maxLength={120}
          />
          {hits.length > 0 && (
            <ul className="liste">
              {hits.slice(0, 30).map((hit) => (
                <li key={hit.id}><button type="button" className="mahlzeit" onClick={() => setRecipe(hit)}>
                  <Photo recipe={hit} /><div><h3 className="karten-titel">{hit.title}</h3></div>
                </button></li>
              ))}
            </ul>
          )}
        </>
      )}
      <button className="knopf" disabled={busy || !day || (!recipe && !text.trim())}>
        {recipe || !text.trim() ? 'Einplanen' : `„${text.trim()}“ einplanen`}
      </button>
    </form>
  )
}

export function PlanEntrySheet({ entry, eaten, onClose, onLog }: Props & { entry: PlanEntry; eaten: boolean; onLog: () => void }) {
  const { byId } = useLibrary()
  const recipe = entry.recipeId ? byId.get(entry.recipeId) : undefined
  return (
    <Sheet title={recipe?.title ?? entry.text ?? 'Gelöschtes Rezept'} onClose={onClose}>
      <PlanEntryForm entry={entry} recipe={recipe} eaten={eaten} onLog={onLog} />
    </Sheet>
  )
}

function PlanEntryForm({ entry, recipe, eaten, onLog }: { entry: PlanEntry; recipe?: Recipe; eaten: boolean; onLog: () => void }) {
  const close = useCloseSheet()
  const today = useToday()
  const [meal, setMeal] = useState(entry.meal)
  const [amount, setAmount] = useState(entry.amount)
  const changed = meal !== entry.meal || amount !== entry.amount
  const [busy, submit] = useSubmit(async () => {
    await save(['plan', { ...entry, meal, amount }])
    close(() => notify('Plan geändert', () => save(['plan', entry])))
  })
  const [removing, takeOut] = useSubmit(async () => {
    const undo = await remove(['plan', entry])
    close(() => notify('Aus dem Plan entfernt', undo))
  })
  return (
    <form className="stapel" onSubmit={submit}>
      <span className="leise">Geplant für {dayName(entry.day, today)}{eaten && ', schon gegessen'}</span>
      <MealChoice value={meal} onChange={setMeal} />
      {recipe && <Portions value={amount} onChange={setAmount} step={0.5} />}
      {changed ? <button className="knopf" disabled={busy}>Speichern</button>
        : !eaten && entry.day <= today && (recipe || entry.text)
          && <button type="button" className="knopf" onClick={() => close(onLog)}>Als gegessen eintragen</button>}
      {recipe && <Link className="knopf knopf--zweit" to={`rezept/${recipe.id}`}>Rezept öffnen</Link>}
      <button type="button" className="knopf knopf--loeschen" disabled={removing} onClick={() => void takeOut()}>Aus dem Plan entfernen</button>
    </form>
  )
}

/** Trägt etwas Geplantes als gegessen ein. */
export function LogPlannedSheet({ entry, onClose }: Props & { entry: PlanEntry }) {
  const { byId } = useLibrary()
  const recipe = entry.recipeId ? byId.get(entry.recipeId) : undefined
  const shared = { day: entry.day, meal: entry.meal, planEntryId: entry.id, onClose }
  return recipe ? <RecipeLogSheet recipe={recipe} amount={entry.amount} {...shared} /> : <QuickSheet name={entry.text} {...shared} />
}

// ---------- Gewicht ----------

export const WeightSheet = ({ onClose }: Props) => <Sheet title="Gewicht eintragen" onClose={onClose}><WeightForm /></Sheet>

function WeightForm() {
  const close = useCloseSheet()
  const today = useToday()
  const [day, setDay] = useState(today)
  const [text, setText] = useState('')
  const weights = useLive(allWeights, []) ?? []
  const same = weights.find((weight) => weight.day === day)
  const { value, error } = checkNumber(text, { min: 20, max: 400 })
  // Beim Tippen von „78“ steht kurz „7“ da. Das ist noch kein Fehler.
  const tooEarly = (parseNumber(text) ?? 0) < 20 && text.length < 3 && parseNumber(text) !== undefined
  const [busy, submit] = useSubmit(async () => {
    if (value === undefined) return
    const undo = await saveWeight(day, value)
    close(() => notify(`${kilos(value)} eingetragen`, undo))
  })
  const [removing, takeOut] = useSubmit(async () => {
    const undo = await remove(['weights', same!])
    close(() => notify('Gewicht gelöscht', undo))
  })
  return (
    <form className="stapel" onSubmit={submit}>
      <Field
        label="Gewicht" decimal data-fokus unit="kg" className="gross" value={text} onChange={setText} error={tooEarly ? undefined : error}
        placeholder={weights.length ? inputText(weights.at(-1)!.kg) : ''}
      />
      <Field label="Tag" type="date" value={day} max={today} required onChange={setDay} />
      {same && <span className="leise">Für diesen Tag sind {kilos(same.kg)} eingetragen. Eine neue Eingabe ersetzt den Wert.</span>}
      <button className="knopf" disabled={busy || value === undefined || !day || day > today}>Eintragen</button>
      {same && <button type="button" className="knopf knopf--loeschen" disabled={removing} onClick={() => void takeOut()}>Wert löschen</button>}
    </form>
  )
}

// ---------- Ziele ----------

export const GOALS: { key: NutrientKey; unit: string }[] = [
  { key: 'kcal', unit: 'kcal' }, { key: 'protein', unit: 'g' }, { key: 'carbs', unit: 'g' }, { key: 'fat', unit: 'g' }, { key: 'fiber', unit: 'g' },
]

export const GoalSheet = ({ goal, onClose }: Props & { goal?: Goal }) =>
  <Sheet title="Deine Ziele" onClose={onClose}><GoalForm goal={goal} /></Sheet>

function GoalForm({ goal }: { goal?: Goal }) {
  const close = useCloseSheet()
  const today = useToday()
  const [texts, setTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries([...GOALS.map(({ key }) => [key, inputText(goal?.nutrients[key])]), ['weight', inputText(goal?.weightKg)]]))
  const checks = Object.fromEntries(Object.entries(texts).map(([key, text]) =>
    [key, checkNumber(text, key === 'weight' ? { min: 20, max: 400 } : { min: 1 })]))
  const valid = Object.values(checks).every((check) => !check.error)
  const [busy, submit] = useSubmit(async () => {
    const nutrients: Goal['nutrients'] = {}
    for (const { key } of GOALS) if (checks[key].value !== undefined) nutrients[key] = checks[key].value
    await saveGoal(today, { nutrients, weightKg: checks.weight.value })
    close(() => notify('Ziele gespeichert'))
  })
  const field = (key: string, label: string, unit: string) => (
    <Field
      key={key} decimal label={label} unit={unit} placeholder="Kein Ziel" value={texts[key]} error={checks[key].error}
      onChange={(text) => setTexts({ ...texts, [key]: text })} {...(key === 'kcal' ? { 'data-fokus': true } : {})}
    />
  )
  return (
    <form className="stapel" onSubmit={submit}>
      <p className="leise">Gelten pro Tag und ab heute, frühere Tage behalten ihr Ziel. Du legst sie selbst fest, sie sind keine medizinische Empfehlung.</p>
      <div className="zwei">
        {GOALS.map(({ key, unit }) => field(key, NUTRIENT_NAME[key]!, unit))}
        {field('weight', 'Zielgewicht', 'kg')}
      </div>
      <button className="knopf" disabled={busy || !valid}>Speichern</button>
    </form>
  )
}

