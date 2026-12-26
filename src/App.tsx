import { CalendarDays, CookingPot, NotebookText, Plus, Sun } from 'lucide-react'
import { Component, useEffect, useRef, type ReactNode } from 'react'
import { LibraryProvider } from './live'
import { Link, usePath } from './router'
import { Add } from './screens/Add'
import { Diary } from './screens/Diary'
import { Import, ImportReview } from './screens/Import'
import { ImportSetup } from './screens/ImportSetup'
import { Plan } from './screens/Plan'
import { Progress } from './screens/Progress'
import { RecipeEdit } from './screens/RecipeEdit'
import { Recipes } from './screens/Recipes'
import { RecipeView } from './screens/RecipeView'
import { Shopping } from './screens/Shopping'
import { SettingsScreen } from './screens/SettingsScreen'
import { Today } from './screens/Today'
import { ToastArea } from './ui'

const AREAS = [
  { path: 'heute', name: 'Heute', icon: Sun },
  { path: 'rezepte', name: 'Rezepte', icon: CookingPot },
  { path: 'tagebuch', name: 'Tagebuch', icon: NotebookText },
  { path: 'plan', name: 'Plan', icon: CalendarDays },
]

/** Ansicht zur Adresse. area ist der aktive Hauptbereich, bar blendet die Navigationsleiste ein. */
function screenFor(path: string): { screen: ReactNode; area: string; bar?: boolean } {
  const [name, ...params] = path.split('/')
  switch (name) {
    case 'rezepte': return { screen: <Recipes />, area: 'rezepte', bar: true }
    case 'rezept-neu': return { screen: <RecipeEdit key="neu" />, area: 'rezepte' }
    case 'rezept-import': return { screen: <Import key={path} id={params[0]} />, area: 'rezepte' }
    case 'rezept-pruefen': return { screen: <ImportReview />, area: 'rezepte' }
    case 'import-einrichten': return { screen: <ImportSetup />, area: 'rezepte' }
    case 'rezept':
      return { screen: params[1] === 'bearbeiten' ? <RecipeEdit key={params[0]} id={params[0]} /> : <RecipeView key={params[0]} id={params[0]} />, area: 'rezepte' }
    case 'tagebuch': return { screen: <Diary param={params[0]} />, area: 'tagebuch', bar: true }
    case 'eintragen': return { screen: <Add key={path} params={params} />, area: 'tagebuch' }
    case 'plan': return { screen: <Plan />, area: 'plan', bar: true }
    case 'einkaufsliste': return { screen: <Shopping />, area: 'plan' }
    case 'verlauf': return { screen: <Progress />, area: 'heute' }
    case 'einstellungen': return { screen: <SettingsScreen />, area: 'heute' }
    default: return { screen: <Today />, area: 'heute', bar: true }
  }
}

function Shell() {
  const path = usePath()
  const { screen, area, bar } = screenFor(path)
  const main = useRef<HTMLElement>(null)
  const view = path.split('/')[0]
  useEffect(() => { main.current?.focus({ preventScroll: true }) }, [view])
  const [, day] = path.split('/')
  return (
    <div className={`app ${bar ? '' : 'app--ohne-leiste'}`}>
      <main ref={main} tabIndex={-1}>{screen}</main>
      <div className="leiste">
        <nav aria-label="Hauptbereiche">
          {AREAS.map(({ path: to, name, icon: Icon }) => (
            <Link key={to} to={to} aria-current={to === area ? 'page' : undefined}><Icon size={23} strokeWidth={1.75} />{name}</Link>
          ))}
        </nav>
        <Link to={view === 'tagebuch' && day ? `eintragen/${day}` : 'eintragen'} className="rundknopf rundknopf--plus" aria-label="Essen eintragen"><Plus size={28} /></Link>
      </div>
      <ToastArea />
    </div>
  )
}

export function Failure({ error }: { error: unknown }) {
  return (
    <div className="kopf leer">
      <h1 className="titel">Das hat nicht geklappt</h1>
      <p>Deine gespeicherten Daten sind davon nicht betroffen. Lade die App neu. Bleibt der Fehler, schick mir bitte diesen Text:</p>
      <p className="leise">{error instanceof Error ? `${error.name}: ${error.message}` : String(error)}</p>
      <button className="knopf" onClick={() => location.reload()}>Neu laden</button>
    </div>
  )
}

class Boundary extends Component<{ children: ReactNode }, { error?: unknown }> {
  state: { error?: unknown } = {}
  static getDerivedStateFromError(error: unknown) { return { error } }
  render() { return this.state.error ? <Failure error={this.state.error} /> : this.props.children }
}

export const App = () => <Boundary><LibraryProvider><Shell /></LibraryProvider></Boundary>
