/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
type AnyRecord = any

/**
 * Ein Umbau der Struktur. Dieselbe Funktion wandelt die Datenbank auf dem Gerät und
 * alte Sicherungsdateien um. Sie bekommt einen Datensatz und gibt den neuen zurück.
 */
export interface Migration {
  to: number
  stores?: Record<string, string | null>
  records: Record<string, (record: AnyRecord) => AnyRecord>
}

/** Lückenlos aufsteigend ab 2. Veröffentlichte Einträge nie mehr ändern. */
export const migrations: Migration[] = []

export const currentVersion = (steps: Migration[]) => steps.at(-1)?.to ?? 1

export function migrateTables(
  tables: Record<string, AnyRecord[]>, from: number, steps: Migration[],
): Record<string, AnyRecord[]> {
  const result = { ...tables }
  for (const step of steps.filter((s) => s.to > from)) {
    for (const [table, change] of Object.entries(step.records)) {
      result[table] = (result[table] ?? []).map(change)
    }
  }
  return result
}
