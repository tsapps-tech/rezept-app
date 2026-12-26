import { ChevronLeft, Plus } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { addDays, toDate, weekOf } from '../data/days'
import { add, eaten } from '../data/nutrition'
import { allWeights, diaryBetween, goalFor } from '../data/store'
import type { Day, DiaryEntry, Weight } from '../data/types'
import { dateFull, dateShort, grams, kcal, kilos, known, NUTRIENT_NAME, number, sumText, weekdayShort } from '../format'
import { useLive, useToday } from '../live'
import { back } from '../router'
import { Choice, RoundButton, Warning } from '../ui'
import { WeightSheet } from './sheets'

const RANGES = { month: 28, quarter: 91, year: 365 }
type Range = keyof typeof RANGES

function WeightChart({ weights, from, to }: { weights: Weight[]; from: Day; to: Day }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(346)
  const [picked, setPicked] = useState<string>()
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  const values = weights.map((weight) => weight.kg)
  const low = Math.floor(Math.min(...values))
  const high = Math.max(low + 1, Math.ceil(Math.max(...values)))
  const [start, end] = [toDate(from).getTime(), toDate(to).getTime()]
  const x = (day: Day) => 10 + ((toDate(day).getTime() - start) / (end - start)) * (width - 64)
  const y = (kg: number) => 140 - ((kg - low) / (high - low)) * 100
  const active = weights.find((weight) => weight.id === picked) ?? weights.at(-1)!

  function pick(event: PointerEvent) {
    const at = event.clientX - box.current!.getBoundingClientRect().left
    setPicked(weights.reduce((a, b) => (Math.abs(x(b.day) - at) < Math.abs(x(a.day) - at) ? b : a)).id)
  }
  return (
    <div ref={box} className="diagramm">
      <svg
        width={width} height={172} role="img"
        aria-label={`Gewicht: ${weights.map((weight) => `${dateShort(weight.day)} ${kilos(weight.kg)}`).join(', ')}`}
        onPointerDown={pick} onPointerMove={(event) => { if (event.pointerType === 'mouse' || event.buttons) pick(event) }}
      >
        <path className="hilfslinie" d={`M0 40H${width}M0 140H${width}`} />
        <polyline points={weights.map((weight) => `${x(weight.day)},${y(weight.kg)}`).join(' ')} />
        <circle r={6} cx={x(active.day)} cy={y(active.kg)} />
        <text x={width} y={34} textAnchor="end">{high} kg</text>
        <text x={width} y={134} textAnchor="end">{low} kg</text>
        <text x={0} y={165}>{dateShort(from)}</text>
        <text x={width} y={165} textAnchor="end">{dateShort(to)}</text>
      </svg>
      <span className="leise">{dateFull(active.day)}: {kilos(active.kg)}</span>
    </div>
  )
}

function average(entries: DiaryEntry[]) {
  const days = new Set(entries.map((entry) => entry.day)).size
  return { days, sums: add(entries.map(eaten)), kcal: days ? add(entries.map(eaten)).kcal!.amount / days : 0 }
}

export function Progress() {
  const today = useToday()
  const [range, setRange] = useState<Range>('month')
  const [picked, setPicked] = useState<Day>()
  const [open, setOpen] = useState(false)
  const week = weekOf(today)
  const data = useLive(async () => ({
    weights: await allWeights(), goal: await goalFor(today), entries: await diaryBetween(week[0], week[6]),
    before: await diaryBetween(addDays(week[0], -7), addDays(week[0], -1)),
  }), [today])
  if (!data) return null

  const { goal } = data
  const latest = data.weights.at(-1)
  const from = addDays(today, -RANGES[range])
  const weights = data.weights.filter((weight) => weight.day >= from)
  const change = weights.length > 1 ? weights.at(-1)!.kg - weights[0].kg : 0

  const target = goal?.nutrients.kcal
  const now = average(data.entries.filter((entry) => entry.day <= today))
  const before = average(data.before)
  const day = picked ?? today
  const perDay = week.map((date) => {
    const entries = data.entries.filter((entry) => entry.day === date)
    return { date, count: entries.length, kcal: add(entries.map(eaten)).kcal! }
  })
  const top = Math.max(target ?? 0, ...perDay.map((d) => d.kcal.amount), 1)
  const chosen = perDay.find((d) => d.date === day)

  return (
    <>
      <header className="kopf">
        <div className="zwischen mittig">
          <RoundButton label="Zurück" onClick={() => back()}><ChevronLeft /></RoundButton>
          <button className="knopf knopf--zweit knopf--klein" onClick={() => setOpen(true)}><Plus size={20} />Gewicht</button>
        </div>
        <h1 className="titel-gross">Verlauf</h1>
      </header>
      <div className="inhalt">
        <section className="stapel ohne-linie">
          <Choice
            label="Zeitraum" value={range} onChange={setRange}
            options={[['month', '4 Wochen'], ['quarter', '3 Monate'], ['year', 'Jahr']]}
          />
          <div className="zwischen">
            <h2 className="abschnitt">{latest ? kilos(latest.kg) : 'Gewicht'}</h2>
            {weights.length > 1 && <span className="leise">
              {Math.abs(change) < 0.05 ? 'Unverändert' : `${kilos(Math.abs(change))} ${change < 0 ? 'weniger' : 'mehr'}`} seit {dateShort(weights[0].day)}
            </span>}
          </div>
          {goal?.weightKg && <span className="leise">Zielgewicht {kilos(goal.weightKg)}</span>}
          {weights.length ? <WeightChart key={range} weights={weights} from={from} to={today} />
            : <span>{latest ? 'In diesem Zeitraum gibt es keinen Wert.' : 'Noch kein Gewicht eingetragen.'}</span>}
        </section>
        <section className="stapel">
          <div>
            <h2 className="abschnitt">{now.days ? `Diese Woche ${kcal(now.kcal)} am Tag` : 'Diese Woche'}</h2>
            <span className="leise">
              {now.days ? `Durchschnitt aus ${now.days} ${now.days === 1 ? 'Tag' : 'Tagen'} mit Einträgen.` : 'Noch keine Einträge in dieser Woche.'}
              {before.days > 0 && ` Vorwoche: ${number(before.kcal)}.`}
            </span>
          </div>
          <div className="wochenbalken">
            {target && <span className="ziel" style={{ bottom: 28 + (target / top) * 116 }}><span>Ziel {number(target)}</span></span>}
            {perDay.map((d) => (
              <button
                key={d.date} aria-pressed={d.date === day} onClick={() => setPicked(d.date)}
                aria-label={`${dateFull(d.date)}: ${d.count ? sumText(d.kcal, kcal, d.count) : 'keine Einträge'}`}
              >
                <i style={{ height: (d.kcal.amount / top) * 116 }} /><span>{weekdayShort(d.date)}</span>
              </button>
            ))}
          </div>
          {chosen && <span className="leise">{dateFull(chosen.date)}: {chosen.count ? sumText(chosen.kcal, kcal, chosen.count) : 'keine Einträge'}</span>}
          {now.sums.kcal!.missing > 0 && <div><Warning>Einige Einträge haben keine Kalorienangabe</Warning></div>}
        </section>
        {now.days > 0 && (
          <section className="stapel eng">
            <h2 className="abschnitt">Nährwerte am Tag</h2>
            <span className="leise">Durchschnitt dieser Woche</span>
            {(['protein', 'carbs', 'fat'] as const).map((key) => {
              const sum = now.sums[key]!
              const value = sum.amount / now.days
              const wanted = goal?.nutrients[key]
              const count = data.entries.filter((entry) => entry.day <= today).length
              return (
                <div className="wertzeile" key={key}>
                  <span>{NUTRIENT_NAME[key]}</span>
                  <span className="balken">{wanted && <i style={{ width: `${Math.min(100, (value / wanted) * 100)}%`, background: `var(--${key})` }} />}</span>
                  <span className="rechts"><b className="zahl klein">{known(sum, count) ? sumText({ ...sum, amount: value }, grams) : '–'}</b>{wanted && <span className="leise"> / {grams(wanted)}</span>}</span>
                </div>
              )
            })}
          </section>
        )}
      </div>
      {open && <WeightSheet onClose={() => setOpen(false)} />}
    </>
  )
}
