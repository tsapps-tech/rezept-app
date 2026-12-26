import { ChevronRight, Download, X } from 'lucide-react'
import { useState } from 'react'
import { createBackup, readBackup, restoreBackup } from '../data/backup'
import { toDay } from '../data/days'
import { backupState, db, goalFor, markBackedUp } from '../data/store'
import { dateLong, kilos, NUTRIENT_NAME, number } from '../format'
import { useLive, useToday } from '../live'
import { back } from '../router'
import { getTheme, setTheme, type Theme } from '../theme'
import { Choice, notify, notifyError, RoundButton, Sheet, useCloseSheet, useSubmit } from '../ui'
import { GOALS, GoalSheet } from './sheets'

type Content = ReturnType<typeof readBackup>

export function SettingsScreen() {
  const today = useToday()
  const [theme, chooseTheme] = useState<Theme>(getTheme)
  const [sheet, setSheet] = useState<'goals' | 'sources' | { save: File } | { restore: Content }>()
  const data = useLive(async () => ({ goal: await goalFor(today), backup: await backupState() }), [today])
  const [preparing, prepare] = useSubmit(async () => {
    try {
      const file = await createBackup(db)
      setSheet({ save: new File([file], `rezept-app-${today}.zip`, { type: 'application/zip' }) })
    } catch {
      notifyError('Die Sicherung konnte nicht erstellt werden.')
    }
  })
  if (!data) return null
  const { goal, backup } = data
  const close = () => setSheet(undefined)

  async function choose(file: File | undefined) {
    if (!file) return
    try {
      setSheet({ restore: readBackup(new Uint8Array(await file.arrayBuffer())) })
    } catch (error) {
      notifyError((error as Error).message)
    }
  }
  const row = (label: string, value: string) => (
    <button key={label} className="einstellung" onClick={() => setSheet('goals')}>
      <span>{label}</span><span className="zahl klein">{value}</span><ChevronRight size={20} />
    </button>
  )
  return (
    <>
      <header className="kopf">
        <div className="zwischen mittig">
          <h1 className="titel-gross">Einstellungen</h1>
          <RoundButton label="Schließen" onClick={() => back()}><X /></RoundButton>
        </div>
      </header>
      <div className="inhalt">
        <section className="ohne-linie">
          <h2 className="abschnitt">Deine Ziele</h2>
          <p className="leise">Gelten pro Tag. Du legst sie selbst fest, sie sind keine medizinische Empfehlung.</p>
          {GOALS.map(({ key, unit }) =>
            row(NUTRIENT_NAME[key]!, goal?.nutrients[key] ? `${number(goal.nutrients[key], 1)}\u00a0${unit}` : 'Kein Ziel'))}
          {row('Zielgewicht', goal?.weightKg ? kilos(goal.weightKg) : 'Kein Ziel')}
        </section>
        <section className="stapel">
          <h2 className="abschnitt">Darstellung</h2>
          <Choice
            label="Darstellung" value={theme} options={[['auto', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']]}
            onChange={(next) => { setTheme(next); chooseTheme(next) }}
          />
        </section>
        <section className="stapel">
          <div>
            <h2 className="abschnitt">Sicherung</h2>
            <p className="leise">
              Deine Daten liegen nur auf diesem Gerät. {backup.last ? `Letzte Sicherung: ${dateLong(toDay(new Date(backup.last)))}.` : 'Es gibt noch keine Sicherung.'}
              {' '}Die App erinnert dich nach sieben Tagen mit ungesicherten Einträgen.
            </p>
          </div>
          <button className="knopf knopf--zweit" disabled={preparing} onClick={() => void prepare()}>
            <Download size={21} />{preparing ? 'Wird vorbereitet …' : 'Jetzt sichern'}
          </button>
          <label className="knopf knopf--text">
            Aus Sicherung wiederherstellen
            <input type="file" accept=".zip,application/zip" onChange={(event) => { void choose(event.target.files?.[0]); event.target.value = '' }} />
          </label>
        </section>
        <section>
          <button className="einstellung" onClick={() => setSheet('sources')}><span>Bausteine und Lizenzen</span><ChevronRight size={20} /></button>
          <p className="leise">App-Stand: {__BUILD__}</p>
        </section>
      </div>
      {sheet === 'goals' && <GoalSheet goal={goal} onClose={close} />}
      {sheet === 'sources' && (
        <Sheet title="Bausteine und Lizenzen" onClose={close}>
          <p>Die App nutzt ausschließlich kostenlose, freie Bausteine:</p>
          <p>React, Vite und fflate (MIT), Dexie (Apache 2.0), Symbole von Lucide (ISC), Schriften Source Serif 4 und Source Sans 3 von Adobe (SIL Open Font License 1.1), Zutatenbilder aus Fluent Emoji von Microsoft (MIT, teils umgefärbt).</p>
          <p>Nährwerte der Grundzutaten: Max Rubner-Institut (2025), Bundeslebensmittelschlüssel (BLS), Version 4.0, Karlsruhe, DOI 10.25826/Data20251217-134202-0, <a className="wann" href="https://creativecommons.org/licenses/by/4.0/deed.de" target="_blank" rel="noreferrer">CC BY 4.0</a>. Für die App ausgewählt und umgewandelt. Übliche Gewichte wie „1 Zwiebel“ sind eigene Schätzungen.</p>
          <a className="knopf knopf--zweit" href="./lizenzen.txt" target="_blank" rel="noreferrer">Lizenztexte öffnen</a>
        </Sheet>
      )}
      {typeof sheet === 'object' && 'save' in sheet && <Sheet title="Sicherung ist bereit" onClose={close}><SaveFile file={sheet.save} /></Sheet>}
      {typeof sheet === 'object' && 'restore' in sheet && <Sheet title="Sicherung einspielen?" onClose={close}><Restore content={sheet.restore} /></Sheet>}
    </>
  )
}

/** Eigener Schritt, weil das iPhone den Teilen-Dialog nur direkt nach einem Tippen erlaubt. */
function SaveFile({ file }: { file: File }) {
  const close = useCloseSheet()
  const [createdAt] = useState(() => new Date(file.lastModified).toISOString())
  const share = navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches
  const [busy, submit] = useSubmit(async () => {
    if (share) {
      try {
        await navigator.share({ files: [file] })
      } catch (error) {
        if ((error as Error).name !== 'AbortError') notifyError('Die Datei konnte nicht geteilt werden.')
        return
      }
    } else {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = file.name
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
    }
    await markBackedUp(createdAt)
    close(() => notify('Sicherung gespeichert'))
  })
  return (
    <div className="stapel">
      <p>{share ? 'Tippe auf „Datei sichern“ und wähle danach „In Dateien sichern“.' : 'Die Datei landet in deinem Download-Ordner.'}</p>
      <p className="leise">{file.name}, {number(Math.max(0.1, file.size / 1e6), 1)}&nbsp;MB. Die Datei ist nicht verschlüsselt. Bewahre sie so auf, dass nur du darankommst.</p>
      <button className="knopf" disabled={busy} onClick={() => void submit()}>Datei sichern</button>
    </div>
  )
}

function Restore({ content }: { content: Content }) {
  const close = useCloseSheet()
  const count = (table: string) => content.tables[table]?.filter((record) => !record.deletedAt).length ?? 0
  const [busy, submit] = useSubmit(async () => {
    try {
      await restoreBackup(db, content)
      await markBackedUp(content.createdAt)
    } catch {
      return notifyError('Einspielen hat nicht geklappt. Deine bisherigen Daten sind unverändert.')
    }
    close(() => notify('Sicherung eingespielt'))
  })
  return (
    <div className="stapel">
      <p>Sicherung vom {dateLong(toDay(new Date(content.createdAt)))}. Rezepte: {count('recipes')}, Tagebucheinträge: {count('diary')}, Gewichtswerte: {count('weights')}.</p>
      <p><b>Sie ersetzt alles, was jetzt in der App steht.</b> Das lässt sich nicht rückgängig machen.</p>
      <button className="knopf knopf--loeschen" disabled={busy} onClick={() => void submit()}>{busy ? 'Wird eingespielt …' : 'Alles ersetzen'}</button>
      <button className="knopf knopf--text" onClick={() => close()}>Abbrechen</button>
    </div>
  )
}
