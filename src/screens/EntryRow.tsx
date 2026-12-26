import { useState } from 'react'
import { eaten } from '../data/nutrition'
import type { DiaryEntry } from '../data/types'
import { known, MEAL_NAME, number, portions } from '../format'
import { useLibrary } from '../live'
import { Photo } from '../ui'
import { EntrySheet } from './sheets'

export const entryAmount = (entry: DiaryEntry) =>
  entry.entered ? `${number(entry.entered.amount, 2)}\u00a0${entry.entered.unit}`
    : entry.snapshot.per.unit === 'serving' ? portions(entry.amount) : `${number(entry.amount, 1)}\u00a0${entry.snapshot.per.unit}`

export function entryKcal(entry: DiaryEntry): string {
  const { kcal } = eaten(entry)
  return known(kcal) ? `${kcal!.missing ? 'mind. ' : ''}${kcal!.estimated ? 'ca. ' : ''}${number(kcal!.amount)}` : '–'
}

/** Ein Tagebucheintrag. Antippen öffnet das Blatt zum Ändern. */
export function EntryRow({ entry, withMeal }: { entry: DiaryEntry; withMeal?: boolean }) {
  const [open, setOpen] = useState(false)
  const recipe = useLibrary().byId.get(entry.recipeId ?? '')
  return (
    <>
      <button className="mahlzeit" onClick={() => setOpen(true)}>
        {recipe?.imageId && <Photo recipe={recipe} />}
        <span className="mahlzeit-text">
          <span className="karten-titel">{entry.snapshot.name}</span>
          <span className="leise">{[withMeal && MEAL_NAME[entry.meal], entry.kind !== 'quick' && entryAmount(entry)].filter(Boolean).join(', ')}</span>
        </span>
        <span className="zahl klein" aria-label={`${entryKcal(entry)} Kilokalorien`}>{entryKcal(entry)}</span>
      </button>
      {open && <EntrySheet entry={entry} onClose={() => setOpen(false)} />}
    </>
  )
}
