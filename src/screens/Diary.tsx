import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useRef } from 'react'
import { addDays, isDay, weekOf } from '../data/days'
import { add, eaten } from '../data/nutrition'
import { diaryBetween, goalFor } from '../data/store'
import type { Day } from '../data/types'
import { dateFull, dateLong, dayNumber, MEAL_NAME, MEALS, number, sumText, weekday, weekdayShort } from '../format'
import { useLive, useToday } from '../live'
import { go, Link } from '../router'
import { RoundButton } from '../ui'
import { EntryRow } from './EntryRow'
import { DayTotals } from './Today'

export function Diary({ param }: { param?: string }) {
  const today = useToday()
  const day = isDay(param) ? param : today
  const start = useRef<{ x: number; y: number } | null>(null)
  const data = useLive(async () => ({ entries: await diaryBetween(day, day), goal: await goalFor(day) }), [day])
  const show = (next: Day) => go(next === today ? 'tagebuch' : `tagebuch/${next}`, { replace: true })

  return (
    <>
      <header className="kopf">
        <div className="zwischen mittig">
          <h1 className="titel-gross">{weekday(day)}</h1>
          <span className="zeile eng">
            <RoundButton label="Vorige Woche" onClick={() => show(addDays(day, -7))}><ChevronLeft /></RoundButton>
            <RoundButton label="Nächste Woche" onClick={() => show(addDays(day, 7))}><ChevronRight /></RoundButton>
          </span>
        </div>
        <div className="zwischen mittig datum">
          <span className="leise">{dateLong(day)}{day === today && ', heute'}</span>
          {day !== today && <button className="knopf knopf--text" onClick={() => show(today)}>Zu heute</button>}
        </div>
        <div
          className="woche"
          onTouchStart={(event) => { start.current = { x: event.touches[0].clientX, y: event.touches[0].clientY } }}
          onTouchEnd={(event) => {
            const x = event.changedTouches[0].clientX - start.current!.x
            const y = event.changedTouches[0].clientY - start.current!.y
            if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) show(addDays(day, x < 0 ? 7 : -7))
          }}
        >
          {weekOf(day).map((date) => (
            <button key={date} aria-pressed={date === day} aria-label={dateFull(date)} className={date === today ? 'ist-heute' : ''} onClick={() => show(date)}>
              {weekdayShort(date)}<b>{dayNumber(date)}</b>
            </button>
          ))}
        </div>
      </header>
      {data && (
        <div className="inhalt">
          <section className="ohne-linie"><DayTotals sums={add(data.entries.map(eaten))} count={data.entries.length} goal={data.goal} /></section>
          {MEALS.map((meal) => {
            const entries = data.entries.filter((entry) => entry.meal === meal)
            return (
              <section key={meal} className="stapel">
                <div className="zwischen mittig">
                  <h2 className="abschnitt">{MEAL_NAME[meal]}</h2>
                  <span className="zeile eng">
                    {entries.length > 0 && <span className="zahl klein">{sumText(add(entries.map(eaten)).kcal, number, entries.length)}</span>}
                    <Link to={`eintragen/${day}/${meal}`} className="rundknopf" aria-label={`${MEAL_NAME[meal]} eintragen`}><Plus /></Link>
                  </span>
                </div>
                {entries.map((entry) => <EntryRow key={entry.id} entry={entry} />)}
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}
