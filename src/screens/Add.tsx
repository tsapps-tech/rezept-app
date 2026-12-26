import { ChevronDown, Pencil, Plus, Search, X } from 'lucide-react'
import { useState } from 'react'
import { isDay } from '../data/days'
import { recipePerServing } from '../data/nutrition'
import { logAgain, logRecipe, openPlan, recentEntries } from '../data/store'
import type { Meal, PlanEntry, Recipe } from '../data/types'
import { dayName, known, MEAL_NAME, mealNow, MEALS, number, portions, TO_MEAL } from '../format'
import { useLibrary, useLive, useToday } from '../live'
import { back } from '../router'
import { notify, Photo, RoundButton } from '../ui'
import { entryAmount, entryKcal } from './EntryRow'
import { LogPlannedSheet, QuickSheet, RecipeLogSheet } from './sheets'

type Tab = 'recent' | 'recipes'

export function Add({ params }: { params: string[] }) {
  const today = useToday()
  const { recipes, byId, foods } = useLibrary()
  const day = isDay(params[0]) ? params[0] : today
  const [meal, setMeal] = useState<Meal>(() => MEALS.find((m) => m === params[1]) ?? mealNow())
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState<Tab>('recent')
  const [sheet, setSheet] = useState<{ recipe: Recipe } | { planned: PlanEntry } | 'quick'>()
  const [busy, setBusy] = useState(false)
  const data = useLive(async () => ({ recent: await recentEntries(today), plan: await openPlan(day) }), [today, day])
  if (!data) return null

  const target = { day, meal }
  const word = search.trim().toLocaleLowerCase('de')
  const matches = (name: string) => name.toLocaleLowerCase('de').includes(word)
  const recent = data.recent.filter((entry) => matches(entry.snapshot.name))
  const found = recipes.filter((recipe) => matches(recipe.title))
  const planned = word ? [] : data.plan.filter((entry) => entry.text || byId.has(entry.recipeId ?? ''))

  async function log(action: () => Promise<() => Promise<unknown>>) {
    if (busy) return
    setBusy(true)
    try { notify(`Eingetragen ${TO_MEAL[meal]}`, await action()) } finally { setBusy(false) }
  }
  const recipeRow = (recipe: Recipe) => {
    const { kcal } = recipePerServing(recipe, foods)
    return (
      <div className="mahlzeit" key={recipe.id}>
        <button className="mahlzeit" onClick={() => setSheet({ recipe })}>
          <Photo recipe={recipe} />
          <span className="mahlzeit-text"><b>{recipe.title}</b><span className="leise">{portions(1)}</span></span>
          <span className="zahl klein">{known(kcal) ? number(kcal!.amount) : '–'}</span>
        </button>
        <RoundButton label={`${recipe.title} eintragen`} disabled={busy} onClick={() => void log(() => logRecipe(recipe, 1, target))}><Plus /></RoundButton>
      </div>
    )
  }
  const recentList = recent.map((entry) => {
    const recipe = byId.get(entry.recipeId ?? '')
    return (
      <div className="mahlzeit" key={entry.id}>
        {recipe?.imageId && <Photo recipe={recipe} />}
        <span className="mahlzeit-text"><b>{entry.snapshot.name}</b><span className="leise">{entryAmount(entry)}</span></span>
        <span className="zahl klein">{entryKcal(entry)}</span>
        <RoundButton label={`${entry.snapshot.name} eintragen`} disabled={busy} onClick={() => void log(() => logAgain(entry, target))}><Plus /></RoundButton>
      </div>
    )
  })

  return (
    <>
      <header className="kopf">
        <div className="zwischen mittig">
          <label className="titelwahl">
            <h1 className="titel">{MEAL_NAME[meal]}</h1><ChevronDown />
            <select aria-label="Mahlzeit" value={meal} onChange={(event) => setMeal(event.target.value as Meal)}>
              {MEALS.map((m) => <option key={m} value={m}>{MEAL_NAME[m]}</option>)}
            </select>
          </label>
          <RoundButton label="Schließen" onClick={() => back()}><X /></RoundButton>
        </div>
        {day !== today && <span className="leise">Für {dayName(day, today)}</span>}
        {(data.recent.length > 0 || recipes.length > 0) && <>
          <label className="suche"><Search size={20} />
            <input type="search" aria-label="Suchen" placeholder="Zuletzt Gegessenes oder Rezept" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          {!word && <div className="reiter" role="tablist">
            <button role="tab" aria-selected={tab === 'recent'} onClick={() => setTab('recent')}>Zuletzt</button>
            <button role="tab" aria-selected={tab === 'recipes'} onClick={() => setTab('recipes')}>Rezepte</button>
          </div>}
        </>}
      </header>
      <div className="inhalt">
        {word ? (
          <section className="stapel ohne-linie">
            {found.map(recipeRow)}
            {recent.filter((entry) => !byId.has(entry.recipeId ?? '')).length > 0
              && recentList.filter((_, i) => !byId.has(recent[i].recipeId ?? ''))}
            {!found.length && !recent.length && <span>Nichts gefunden. Du kannst es unten selbst eintragen.</span>}
          </section>
        ) : tab === 'recipes' ? (
          <section className="stapel ohne-linie">
            {recipes.length ? recipes.map(recipeRow) : <span>Du hast noch keine Rezepte angelegt.</span>}
          </section>
        ) : <>
          {planned.length > 0 && (
            <section className="stapel ohne-linie">
              <h2 className="abschnitt">Geplant</h2>
              {planned.map((entry) => {
                const recipe = byId.get(entry.recipeId ?? '')
                return (
                  <button className="mahlzeit" key={entry.id} onClick={() => setSheet({ planned: entry })}>
                    {recipe && <Photo recipe={recipe} />}
                    <span className="mahlzeit-text"><b>{recipe?.title ?? entry.text}</b><span className="leise">{MEAL_NAME[entry.meal]}{recipe && `, ${portions(entry.amount)}`}</span></span>
                    <span className="rundknopf" aria-hidden="true"><Plus /></span>
                  </button>
                )
              })}
            </section>
          )}
          <section className={`stapel ${planned.length ? '' : 'ohne-linie'}`}>
            <h2 className="abschnitt">Zuletzt gegessen</h2>
            {recentList.length ? recentList : <span>Hier sammelt sich, was du einträgst. Beim nächsten Mal reicht dann ein Tippen.</span>}
          </section>
        </>}
      </div>
      <div className="fussleiste">
        <button className="knopf knopf--zweit" onClick={() => setSheet('quick')}><Pencil size={20} />Selbst eintragen</button>
      </div>
      {sheet === 'quick' && <QuickSheet {...target} name={search.trim()} onClose={() => setSheet(undefined)} />}
      {typeof sheet === 'object' && ('recipe' in sheet
        ? <RecipeLogSheet {...target} recipe={sheet.recipe} onClose={() => setSheet(undefined)} />
        : <LogPlannedSheet entry={sheet.planned} onClose={() => setSheet(undefined)} />)}
    </>
  )
}
