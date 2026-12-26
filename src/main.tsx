import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App, Failure } from './App'
import { copyBeforeUpgrade } from './data/backup'
import { DB_NAME } from './data/db'
import { currentVersion, migrations } from './data/migrations'
import { clearUnusedImages, db } from './data/store'
import './style.css'
import { applyTextSize, applyTheme } from './theme'
import { notifyError } from './ui'

const root = createRoot(document.getElementById('root')!)

applyTheme()
applyTextSize()
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme())
// Fängt jedes Speichern ab, das scheitert, etwa weil das Gerät voll ist.
addEventListener('unhandledrejection', () => notifyError('Das konnte nicht gespeichert werden. Versuch es noch einmal.'))

async function start() {
  await copyBeforeUpgrade(DB_NAME, currentVersion(migrations))
  await db.open()
  root.render(<StrictMode><App /></StrictMode>)
  void navigator.storage?.persist?.().catch(() => {})
  await clearUnusedImages()
}
start().catch((error) => root.render(<Failure error={error} />))

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {})
