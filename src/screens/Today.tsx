import { ChevronRight, Settings } from 'lucide-react'
import { useState } from 'react'
import { add, eaten, recipePerServing } from '../data/nutrition'
import { allWeights, backupState, diaryBetween, goalFor, openPlan } from '../data/store'
import { addDays } from '../data/days'
import type { Goal, Meal, MainNutrient, NutrientSums, PlanEntry } from '../data/types'
import {
  dateFull, dateShort, duration, grams, kcal, kcalText, kilos, known, MEALS, mealNow, NUTRIENT_NAME, number, sumText, totalMinutes,
} from '../format'
import { useLibrary, useLive, useToday } from '../live'
import { Link } from '../router'
import { Bar, Photo, Warning } from '../ui'
import { EntryRow } from './EntryRow'
import { GoalSheet, LogPlannedSheet, WeightSheet } from './sheets'

const WHEN: Record<Meal, string> = { breakfast: 'Zum Frühstück', lunch: 'Heute Mittag', dinner: 'Heute Abend', snack: 'Als Snack' }

/** Das nächste offene Gericht. Verpasstes erscheint erst, wenn heute nichts mehr folgt. */
function nextMeal(plan: PlanEntry[]): PlanEntry | undefined {
  const sorted = plan.toSorted((a, b) => MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal))
  return sorted.find((entry) => MEALS.indexOf(entry.meal) >= MEALS.indexOf(mealNow())) ?? sorted[0]
}

export function DayTotals({ sums, count, goal }: { sums: NutrientSums; count: number; goal?: Goal }) {
  const target = goal?.nutrients.kcal
  const amount = sums.kcal?.amount ?? 0
  const missing = sums.kcal?.missing ?? 0
  const left = (target ?? 0) - amount
  const title = !target ? `${count ? sumText(sums.kcal, kcal, count) : kcal(0)} gegessen`
    : left >= 0 ? `${missing ? 'Höchstens noch' : 'Noch'} ${kcal(left)}` : `${missing ? 'Mind. ' : ''}${kcal(-left)} über Ziel`
  return (
    <div className="stapel eng">
      <div className="zwischen">
        <h2 className="abschnitt">{title}</h2>
        {target && <span className="leise">{number(amount)} von {number(target)}</span>}
      </div>
      {target && <Bar part={amount / target} label={`${number((amount / target) * 100)} Prozent des Tagesziels`} />}
    </div>
  )
}

const REST: MainNutrient[] = ['fiber', 'sugar', 'saturatedFat', 'salt']

function Nutrients({ sums, count, goal }: { sums: NutrientSums; count: number; goal?: Goal }) {
  const text = (key: MainNutrient) => (count ? sumText(sums[key], grams, count) : grams(0))
  const missing = Math.max(...(['kcal', 'protein', 'carbs', 'fat'] as const).map((key) => sums[key]?.missing ?? 0))
  const estimated = Object.values(sums).some((sum) => sum?.estimated)
  return (
    <>
      <details className="naehrwerte">
        <summary>
          <span className="werte">
            {(['protein', 'carbs', 'fat'] as const).map((key) => {
              const target = goal?.nutrients[key]
              return (
                <span key={key}>
                  <span className="leise">{NUTRIENT_NAME[key]}</span>
                  <span className="zahl">{text(key)}</span>
                  {target && <>
                    <Bar thin part={(sums[key]?.amount ?? 0) / target} label={`Ziel ${grams(target)}`} />
                    <span className="leise klein">von {grams(target)}</span>
                  </>}
                </span>
              )
            })}
          </span>
          <span className="mehr">Weitere Nährwerte<ChevronRight size={18} /></span>
        </summary>
        <dl>
          {REST.map((key) => (
            <div key={key}>
              <dt>{NUTRIENT_NAME[key]}</dt>
              <dd>{text(key)}{goal?.nutrients[key] && <span className="leise"> von {grams(goal.nutrients[key])}</span>}</dd>
            </div>
          ))}
        </dl>
      </details>
      {(missing > 0 || estimated) && (
        <div className="marken">
          {missing > 0 && <Warning>{missing === 1 ? 'Bei einem Eintrag fehlen Nährwerte' : `Bei ${missing} Einträgen fehlen Nährwerte`}</Warning>}
          {estimated && <Warning>Enthält geschätzte Werte</Warning>}
        </div>
      )}
    </>
  )
}

export function Today() {
  const today = useToday()
  const { byId, foods } = useLibrary()
  const [sheet, setSheet] = useState<'goal' | 'weight' | PlanEntry>()
  const data = useLive(async () => {
    const [entries, goal, plan, weights, backup] = await Promise.all([
      diaryBetween(today, today), goalFor(today), openPlan(today), allWeights(), backupState(),
    ])
    return { entries, goal, plan, weights, backup }
  }, [today])
  if (!data) return null
  const { entries, goal, plan, weights, backup } = data

  const next = nextMeal(plan.filter((entry) => entry.text || byId.has(entry.recipeId ?? '')))
  const recipe = next?.recipeId ? byId.get(next.recipeId) : undefined
  const sums = add(entries.map(eaten))
  const weight = weights.at(-1)
  const earlier = weight && weights.findLast((w) => w.day <= addDays(weight.day, -28))
  const change = weight && earlier ? weight.kg - earlier.kg : 0
  const remind = backup.unsavedSince && Date.now() - Date.parse(backup.unsavedSince) > 7 * 864e5
  const settings = <Link to="einstellungen" className={`rundknopf ${recipe ? 'rundknopf--foto' : ''}`} aria-label="Einstellungen"><Settings /></Link>

  return (
    <>
      {recipe ? (
        <div className="aufmacher">
          <Link to={`rezept/${recipe.id}`}>
            <Photo recipe={recipe} grows className={recipe.imageId ? 'foto--heute' : 'foto--heute foto--niedrig'} />
            <span className="wann">{WHEN[next!.meal]}</span>
            <h1 className="titel">{recipe.title}</h1>
            <span className="leise">
              {[totalMinutes(recipe) && duration(totalMinutes(recipe)), known(recipePerServing(recipe, foods).kcal) && `${kcalText(recipePerServing(recipe, foods))} pro Portion`]
                .filter(Boolean).join(', ')}
            </span>
          </Link>
          <div className="auf-foto">{settings}</div>
        </div>
      ) : (
        <header className="kopf">
          <div className="zwischen mittig"><h1 className="titel-gross">Heute</h1>{settings}</div>
          <span className="leise">{dateFull(today)}</span>
          {next && <><span className="wann">{WHEN[next.meal]}</span><h2 className="titel">{next.text}</h2></>}
        </header>
      )}
      <div className="inhalt">
        {next && <button className="knopf knopf--zweit" onClick={() => setSheet(next)}>Als gegessen eintragen</button>}
        {remind && (
          <Link to="einstellungen" className="erinnerung">
            <span><b>Zeit für eine Sicherung</b><br />Deine letzten Einträge liegen nur auf diesem Gerät.</span><ChevronRight />
          </Link>
        )}
        <section className="stapel">
          <DayTotals sums={sums} count={entries.length} goal={goal} />
          {!goal?.nutrients.kcal && <div className="leer">
            <span>Mit einem Tagesziel siehst du hier, wie viel noch übrig ist.</span>
            <button className="knopf knopf--zweit" onClick={() => setSheet('goal')}>Ziel festlegen</button>
          </div>}
          <Nutrients sums={sums} count={entries.length} goal={goal} />
        </section>
        <section className="stapel">
          <h2 className="abschnitt">Heute gegessen</h2>
          {entries.length ? entries.map((entry) => <EntryRow key={entry.id} entry={entry} withMeal />)
            : <span>Noch nichts eingetragen. Der Plus-Knopf unten bringt dich hin.</span>}
        </section>
        <section>
          {weight ? (
            <Link to="verlauf" className="zwischen mittig">
              <h2 className="abschnitt">{kilos(weight.kg)}</h2>
              <span className="leise mit-pfeil">
                {earlier ? (Math.abs(change) < 0.05 ? 'Unverändert' : `${kilos(Math.abs(change))} ${change < 0 ? 'weniger' : 'mehr'}`) + ` seit ${dateShort(earlier.day)}`
                  : `Gewogen am ${dateShort(weight.day)}`}
                <ChevronRight size={20} />
              </span>
            </Link>
          ) : (
            <div className="leer">
              <h2 className="abschnitt">Gewicht</h2>
              <span>Trag dein Gewicht ein, dann entsteht mit der Zeit dein Verlauf.</span>
              <button className="knopf knopf--zweit" onClick={() => setSheet('weight')}>Gewicht eintragen</button>
            </div>
          )}
        </section>
        <section><Link to="verlauf" className="zwischen mittig"><h2 className="abschnitt">Statistik</h2><ChevronRight size={20} /></Link></section>
      </div>
      {sheet === 'goal' && <GoalSheet goal={goal} onClose={() => setSheet(undefined)} />}
      {sheet === 'weight' && <WeightSheet onClose={() => setSheet(undefined)} />}
      {typeof sheet === 'object' && <LogPlannedSheet entry={sheet} onClose={() => setSheet(undefined)} />}
    </>
  )
}
