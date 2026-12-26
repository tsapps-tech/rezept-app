import type { Day } from './types'

/** Rechnet mit Kalendertagen in der Zeitzone des Geräts. */
export function toDay(date: Date): Day {
  const pad = (n: number, length = 2) => String(n).padStart(length, '0')
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function toDate(day: Day): Date {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date)
}

export function addDays(day: Day, count: number): Day {
  const date = toDate(day)
  date.setDate(date.getDate() + count)
  return toDay(date)
}

/** Die sieben Tage der Woche, die am Montag beginnt. */
export function weekOf(day: Day): Day[] {
  const monday = addDays(day, -((toDate(day).getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

export const isDay = (text: string | undefined): text is Day =>
  !!text && /^\d{4}-\d{2}-\d{2}$/.test(text) && toDay(toDate(text)) === text
