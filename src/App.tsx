import { useEffect, useRef, useState, type ReactNode } from 'react'
import { db } from './db'
import { readText } from './ocr'
import { lookupProduct, scanVideo } from './scanner'

type State = 'open' | 'ok' | 'fail'
interface Result {
  state: State
  text: string
}
const open: Result = { state: 'open', text: 'Noch nicht getestet' }
const labels: Record<State, string> = { open: 'Offen', ok: 'Klappt', fail: 'Klappt nicht' }

const message = (error: unknown) => (error instanceof Error ? `${error.name}: ${error.message}` : String(error))

function Card({ title, help, result, children }: { title: string; help: string; result: Result; children?: ReactNode }) {
  return (
    <section className="card">
      <header>
        <h2>{title}</h2>
        <span className={`badge ${result.state}`}>{labels[result.state]}</span>
      </header>
      <p>{help}</p>
      {children}
      <p className="result" role="status">{result.text}</p>
    </section>
  )
}

/** Merkt sich ein Ergebnis, denn für mehrere Tests muss die App neu gestartet werden. */
function useStoredResult(key: string) {
  const [result, setResult] = useState<Result>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? 'null') ?? open
    } catch {
      return open
    }
  })
  useEffect(() => {
    if (result.state !== 'open') localStorage.setItem(key, JSON.stringify(result))
  }, [key, result])
  return [result, setResult] as const
}

function useInstalled(): Result {
  const [installed] = useState(() => matchMedia('(display-mode: standalone)').matches)
  return installed
    ? { state: 'ok', text: 'Die Seite läuft als App vom Home-Bildschirm.' }
    : { state: 'open', text: 'Die Seite läuft gerade im Browser.' }
}

function useOffline(): Result {
  const [ready, setReady] = useState(false)
  const [result, setResult] = useStoredResult('offline')
  const [error, setError] = useState('')

  useEffect(() => {
    // Nur ein Start ohne Internet beweist, dass die Seite offline funktioniert.
    if (import.meta.env.PROD && !navigator.onLine) setResult({ state: 'ok', text: 'Die Seite ist ohne Internet gestartet.' })
    if (!import.meta.env.PROD) setError('In der Entwicklungsansicht ausgeschaltet.')
    else if (!('serviceWorker' in navigator)) setError('Dieser Browser unterstützt keinen Offline-Betrieb.')
    else {
      navigator.serviceWorker.register('./sw.js').catch((reason) => setError(message(reason)))
      navigator.serviceWorker.ready.then(() => setReady(true))
    }
  }, [setResult])

  if (result.state === 'ok') return result
  if (error) return { state: 'fail', text: error }
  if (!ready) return { state: 'open', text: 'Dateien werden für den Offline-Betrieb gespeichert …' }
  return { state: 'open', text: 'Alles gespeichert. Du kannst jetzt den Flugmodus testen.' }
}

function StorageTest({ result, onResult }: { result: Result; onResult: (result: Result) => void }) {
  const [text, setText] = useState('')

  useEffect(() => {
    db.notes.get('test').then(
      (note) => {
        if (!note) return
        setText(note.text)
        const when = new Date(note.savedAt).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })
        onResult({ state: 'ok', text: `„${note.text}“ wiedergefunden, gespeichert am ${when}.` })
      },
      (error) => onResult({ state: 'fail', text: message(error) }),
    )
  }, [onResult])

  async function save() {
    try {
      await db.notes.put({ id: 'test', text: text.trim(), savedAt: new Date().toISOString() })
      const protectedStorage = (await navigator.storage?.persist?.()) ?? false
      onResult({
        state: 'open',
        text: `Gespeichert${protectedStorage ? ' und vor automatischem Löschen geschützt' : ''}. Schließe die App jetzt ganz und öffne sie neu.`,
      })
    } catch (error) {
      onResult({ state: 'fail', text: message(error) })
    }
  }

  return (
    <Card title="Daten speichern" help="Tippe ein Wort ein und speichere es. Nach dem Schließen und Öffnen muss es noch da sein." result={result}>
      <form onSubmit={(event) => { event.preventDefault(); void save() }}>
        <input aria-label="Testwort" placeholder="Zum Beispiel Apfelkuchen" value={text} onChange={(event) => setText(event.target.value)} />
        <button disabled={!text.trim()}>Speichern</button>
      </form>
    </Card>
  )
}

function BarcodeTest({ result, onResult }: { result: Result; onResult: (result: Result) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const scan = useRef<AbortController | null>(null)
  const [active, setActive] = useState(false)

  useEffect(() => () => scan.current?.abort(), [])

  async function start() {
    const controller = new AbortController()
    scan.current = controller
    setActive(true)
    onResult({ state: 'open', text: 'Kamera startet …' })
    let stream: MediaStream | undefined
    try {
      if (!navigator.mediaDevices) throw new Error('Kein Kamerazugriff in diesem Browser')
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      })
      if (controller.signal.aborted) return
      video.current!.srcObject = stream
      await video.current!.play()
      onResult({ state: 'open', text: 'Halte den Barcode einer Verpackung vor die Kamera.' })
      const code = await scanVideo(video.current!, controller.signal)
      if (!code) return
      onResult({ state: 'ok', text: `Barcode ${code}, Produkt wird gesucht …` })
      stream.getTracks().forEach((track) => track.stop())
      setActive(false)
      onResult({ state: 'ok', text: `Barcode ${code}: ${await lookupProduct(code)}` })
    } catch (error) {
      if (!controller.signal.aborted) onResult({ state: 'fail', text: message(error) })
    } finally {
      stream?.getTracks().forEach((track) => track.stop())
      setActive(false)
    }
  }

  function stop() {
    scan.current?.abort()
    setActive(false)
    onResult(open)
  }

  return (
    <Card title="Barcode scannen" help="Erlaube die Kamera und scanne eine beliebige Lebensmittelverpackung." result={result}>
      <video ref={video} className={active ? '' : 'hidden'} playsInline muted />
      <button onClick={active ? stop : () => void start()}>{active ? 'Abbrechen' : 'Kamera starten'}</button>
    </Card>
  )
}

function TextTest({ result, onResult }: { result: Result; onResult: (result: Result) => void }) {
  const [busy, setBusy] = useState(false)
  const [text, setText] = useState('')

  async function read(image: File | undefined) {
    if (!image) return
    setBusy(true)
    setText('')
    onResult({ state: 'open', text: 'Texterkennung wird geladen …' })
    const start = performance.now()
    try {
      const found = await readText(image, (percent) => onResult({ state: 'open', text: `Text wird erkannt: ${percent} %` }))
      setText(found)
      const seconds = Math.round((performance.now() - start) / 1000)
      onResult(found
        ? { state: 'ok', text: `${found.length} Zeichen in ${seconds} Sekunden erkannt. Vergleiche den Text mit dem Bild.` }
        : { state: 'fail', text: 'In diesem Bild wurde kein Text gefunden.' })
    } catch (error) {
      onResult({ state: 'fail', text: message(error) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title="Text aus Bild lesen" help="Wähle den Screenshot eines Rezepts. Das Bild bleibt auf deinem Gerät." result={result}>
      <label className={`button ${busy ? 'disabled' : ''}`}>
        {busy ? 'Bitte warten' : 'Bild auswählen'}
        <input type="file" accept="image/*" disabled={busy} onChange={(event) => { void read(event.target.files?.[0]); event.target.value = '' }} />
      </label>
      {text && <pre>{text}</pre>}
    </Card>
  )
}

export function App() {
  const installed = useInstalled()
  const offline = useOffline()
  const [storage, setStorage] = useState(open)
  const [barcode, setBarcode] = useStoredResult('barcode')
  const [ocr, setOcr] = useStoredResult('ocr')
  const [copied, setCopied] = useState('')

  const summary = [
    ['Home-Bildschirm', installed],
    ['Daten speichern', storage],
    ['Barcode', barcode],
    ['Text aus Bild', ocr],
    ['Offline', offline],
  ] as const

  async function copy() {
    const lines = summary.map(([name, result]) => `${name}: ${labels[result.state]} (${result.text})`)
    try {
      await navigator.clipboard.writeText([...lines, navigator.userAgent].join('\n'))
      setCopied('Kopiert. Füge es im Chat ein.')
    } catch {
      setCopied('Kopieren ging nicht. Mach bitte einen Screenshot.')
    }
  }

  return (
    <main>
      <h1>Testseite</h1>
      <p className="intro">Hier prüfen wir, ob dein iPhone alles kann, was die Rezept-App braucht. Das ist noch nicht das Design der App.</p>
      <Card title="Auf den Home-Bildschirm" help="Tippe in Safari auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Öffne die Seite danach über das neue Symbol." result={installed} />
      <StorageTest result={storage} onResult={setStorage} />
      <BarcodeTest result={barcode} onResult={setBarcode} />
      <TextTest result={ocr} onResult={setOcr} />
      <Card title="Ohne Internet" help="Schalte den Flugmodus ein, schließe die App und öffne sie neu. Teste dann noch einmal ein Bild." result={offline} />
      <button className="wide" onClick={() => void copy()}>Ergebnis kopieren</button>
      <p className="result center" role="status">{copied}</p>
      <footer>Produktdaten: <a href="https://world.openfoodfacts.org">Open Food Facts</a> (ODbL)</footer>
    </main>
  )
}
