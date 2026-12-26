import Dexie, { type EntityTable } from 'dexie'

interface TestNote {
  id: string
  text: string
  savedAt: string
}

export const db = new Dexie('rezept-app-test') as Dexie & { notes: EntityTable<TestNote, 'id'> }
db.version(1).stores({ notes: 'id' })
