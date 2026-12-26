import { Check, ChevronLeft, ChevronRight, Plus, ShoppingBasket } from 'lucide-react'
import { useState } from 'react'
import { addDays } from '../data/days'
import { recipePerServing } from '../data/nutrition'
import { diaryBetween, planBetween } from '../data/store'
import type { Day, PlanEntry } from '../data/types'
import { dateFull, dateLong, dayNumber, kcalText, known, MEAL_NAME, MEALS, weekdayShort } from '../format'
import { useLibrary, useLive, useToday } from '../live'
import { Link } from '../router'
import { Photo, RoundButton } from '../ui'
import { LogPlannedSheet, PlanEntrySheet, PlanSheet } from './sheets'

export function Plan() {
  const today = useToday()
  const { byId, foods } = useLibrary()
  const [offset, setOffset] = useState(0)
  const [sheet, setSheet] = useState<{ add: Day } | { open: PlanEntry } | { log: PlanEntry }>()
  const first = addDays(today, offset)
  const last = addDays(first, 6)
  const data = useLive(async () => ({
    plan: await planBetween(first, last),
    eaten: new Set((await diaryBetween(first, last)).map((entry) => entry.planEntryId)),
  }), [first])
  const count = data?.plan.length ?? 0
  const close = () => setSheet(undefined)

  return (
    <>
      <header className="kopf">
        <div className="zwischen mittig">
          <h1 className="titel-gross">Plan</h1>
          <span className="zeile eng">
            <RoundButton label="Sieben Tage zurück" onClick={() => setOffset(offset - 7)}><ChevronLeft /></RoundButton>
            <RoundButton label="Sieben Tage weiter" onClick={() => setOffset(offset + 7)}><ChevronRight /></RoundButton>
          </span>
        </div>
        <Link to="einkaufsliste" className="knopf knopf--zweit knopf--klein"><ShoppingBasket size={21} />Einkaufsliste</Link>
        <div className="zwischen mittig datum">
          <span className="leise">{dateLong(first)} bis {dateLong(last)}{data && `, ${count === 0 ? 'nichts' : count} geplant`}</span>
          {offset !== 0 && <button className="knopf knopf--text" onClick={() => setOffset(0)}>Zu heute</button>}
        </div>
      </header>
      {data && <ol className="plan">
        {Array.from({ length: 7 }, (_, i) => addDays(first, i)).map((day) => {
          const entries = data.plan.filter((entry) => entry.day === day).sort((a, b) => MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal))
          return (
            <li key={day} className={day === today ? 'ist-heute' : ''}>
              <span className="tag" role="img" aria-label={dateFull(day)}><b>{weekdayShort(day)}</b><span className="zahl">{dayNumber(day)}</span></span>
              <div className="stapel eng">
                {entries.map((entry) => {
                  const recipe = byId.get(entry.recipeId ?? '')
                  const sums = recipe && recipePerServing(recipe, foods)
                  return (
                    <button key={entry.id} className="mahlzeit" onClick={() => setSheet({ open: entry })}>
                      {recipe && <Photo recipe={recipe} className="foto--plan" />}
                      <span className="mahlzeit-text">
                        <span className="karten-titel">{recipe?.title ?? entry.text ?? 'Gelöschtes Rezept'}</span>
                        <span className="leise">{MEAL_NAME[entry.meal]}{sums && known(sums.kcal) && `, ${kcalText(sums)}`}</span>
                        {data.eaten.has(entry.id) && <span className="leise gegessen"><Check size={18} />Gegessen</span>}
                      </span>
                    </button>
                  )
                })}
                <button
                  className={entries.length ? 'knopf knopf--text knopf--klein' : 'knopf knopf--zweit knopf--klein'}
                  aria-label={`Gericht wählen für ${dateFull(day)}`} onClick={() => setSheet({ add: day })}
                ><Plus size={20} />{entries.length ? 'Weiteres Gericht' : 'Gericht wählen'}</button>
              </div>
            </li>
          )
        })}
      </ol>}
      {sheet && 'add' in sheet && <PlanSheet day={sheet.add} onClose={close} />}
      {sheet && 'open' in sheet && (
        <PlanEntrySheet entry={sheet.open} eaten={!!data?.eaten.has(sheet.open.id)} onClose={close} onLog={() => setSheet({ log: sheet.open })} />
      )}
      {sheet && 'log' in sheet && <LogPlannedSheet entry={sheet.log} onClose={close} />}
    </>
  )
}
