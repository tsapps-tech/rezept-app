import Dexie from 'dexie'
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import type { AppDb } from './db'
import { currentVersion, migrateTables, migrations, type Migration } from './migrations'
import type { Image } from './types'

const FORMAT = 'rezept-app-sicherung'
const DEVICE_ONLY = ['device']

interface BackupFile {
  format: typeof FORMAT
  version: number
  createdAt: string
  counts: Record<string, number>
  tables: Record<string, Record<string, unknown>[]>
}

/** Eine ZIP-Datei: daten.json mit allen Tabellen, dazu jedes Bild als eigene Datei. */
export async function createBackup(db: AppDb): Promise<Uint8Array<ArrayBuffer>> {
  const tables: BackupFile['tables'] = {}
  const files: Zippable = {}
  // Eine gemeinsame Transaktion, damit kein halber Zwischenstand in die Datei gerät.
  await db.transaction('r', db.tables, async () => {
    for (const table of db.tables) {
      if (!DEVICE_ONLY.includes(table.name)) tables[table.name] = await table.toArray()
    }
  })
  tables.images = (tables.images as unknown as Image[]).map(({ data, ...info }) => {
    files[`bilder/${info.id}`] = [new Uint8Array(data), { level: 0 }]
    return info
  })
  const content: BackupFile = {
    format: FORMAT, version: db.verno, createdAt: new Date().toISOString(),
    counts: Object.fromEntries(Object.entries(tables).map(([name, rows]) => [name, rows.length])), tables,
  }
  files['daten.json'] = strToU8(JSON.stringify(content))
  return zipSync(files) as Uint8Array<ArrayBuffer>
}

/** Prüft die Datei vollständig und bringt sie auf die heutige Struktur. Ändert noch nichts. */
export function readBackup(file: Uint8Array, steps: Migration[] = migrations): BackupFile {
  let entries: Record<string, Uint8Array>
  let content: BackupFile
  try {
    entries = unzipSync(file)
    content = JSON.parse(strFromU8(entries['daten.json']))
  } catch {
    throw new Error('Die Datei ist beschädigt oder keine Sicherung.')
  }
  if (content.format !== FORMAT) throw new Error('Das ist keine Sicherung dieser App.')
  if (content.version > currentVersion(steps)) {
    throw new Error('Die Sicherung stammt aus einer neueren App-Version. Bitte zuerst die App aktualisieren.')
  }
  for (const [name, count] of Object.entries(content.counts)) {
    if (content.tables[name]?.length !== count) throw new Error('Die Sicherung ist unvollständig.')
  }
  content.tables.images = content.tables.images.map((info) => {
    const data = entries[`bilder/${info.id}`]
    if (!data) throw new Error('In der Sicherung fehlt ein Bild.')
    return { ...info, data: data.slice().buffer }
  })
  return { ...content, tables: migrateTables(content.tables, content.version, steps) }
}

/** Ersetzt alle Daten. Geht dabei etwas schief, bleibt der alte Stand unverändert. */
export async function restoreBackup(db: AppDb, content: BackupFile): Promise<void> {
  const tables = db.tables.filter((table) => !DEVICE_ONLY.includes(table.name))
  await db.transaction('rw', tables, async () => {
    for (const table of tables) {
      await table.clear()
      await table.bulkAdd(content.tables[table.name] ?? [])
    }
  })
}

/**
 * Legt vor einem Umbau eine Kopie an. Bilder fehlen darin, weil Umbauten sie nicht anfassen.
 * Muss vor dem ersten Öffnen der Datenbank laufen.
 */
export async function copyBeforeUpgrade(name: string, targetVersion: number): Promise<boolean> {
  if (!(await Dexie.exists(name))) return false
  const old = await new Dexie(name).open() // ohne Strukturangabe: öffnet den vorhandenen Stand
  try {
    if (old.verno >= targetVersion) return false
    const tables: Record<string, unknown[]> = {}
    const wanted = old.tables.filter((table) => table.name !== 'images')
    await old.transaction('r', wanted, async () => {
      for (const table of wanted) tables[table.name] = await table.toArray()
    })
    const copies = new Dexie(`${name}-kopien`)
    copies.version(1).stores({ copies: 'version' })
    await copies.table('copies').put({ version: old.verno, createdAt: new Date().toISOString(), tables })
    copies.close()
    return true
  } finally {
    old.close()
  }
}
