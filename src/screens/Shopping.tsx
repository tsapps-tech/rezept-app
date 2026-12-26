import { ChevronLeft, ExternalLink, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AISLES, aisleOf, offersUrl } from '../data/groceries'
import { restOf } from '../data/shopping'
import { addShoppingItem, plannedMeals, remove, shoppingItems, syncShopping, toggleItem } from '../data/store'
import type { ShoppingItem } from '../data/types'
import { amountText } from '../format'
import { useLibrary, useLive, useToday } from '../live'
import { back } from '../router'
import { Field, notify, RoundButton, Sheet, useSubmit } from '../ui'
import { IngredientPicture } from './IngredientPicture'

/** Ganze Stücke kauft man ganz. */
function neededText(amount: number, unit: string | undefined): string {
  if (!unit) return amountText({ amount: Math.ceil(amount - 0.001) })
  if ((unit === 'g' || unit === 'ml') && amount >= 1000) return amountText({ amount: amount / 1000, unit: unit === 'g' ? 'kg' : 'l' })
  return amountText({ amount, unit })
}

export function Shopping() {
  const today = useToday()
  const { recipes, foods } = useLibrary()
  const [adding, setAdding] = useState(false)
  const planned = useLive(() => plannedMeals(today), [today])
  const items = useLive(shoppingItems, [])
  useEffect(() => { if (planned) void syncShopping(today) }, [planned, recipes, foods, today])

  const dishes = planned?.filter((entry) => entry.recipeId || entry.foodId).length ?? 0
  const done = items?.filter((item) => item.checked).length ?? 0
  const ownDone = items?.filter((item) => item.checked && item.origin === 'manual') ?? []
  const groups = AISLES.map((aisle) => ({ aisle, items: items?.filter((item) => aisleOf(item.name) === aisle) ?? [] }))
    .filter((group) => group.items.length > 0)
  const summary = [
    dishes > 0 && `Für ${dishes} ${dishes === 1 ? 'Gericht' : 'Gerichte'} in den nächsten sieben Tagen`,
    !!items?.length && `${done} von ${items.length} abgehakt`,
  ].filter(Boolean).join(', ')

  return (
    <>
      <header className="kopf">
        <div><RoundButton label="Zurück" onClick={() => back('plan')}><ChevronLeft /></RoundButton></div>
        <div>
          <h1 className="titel">Einkaufsliste</h1>
          {summary && <p className="leise">{summary}</p>}
        </div>
      </header>
      {items && planned && (
        <div className="inhalt einkauf">
          {groups.length === 0 && (
            <div className="leer">
              <h2 className="abschnitt">Noch nichts zu kaufen</h2>
              <p className="leise">Zutaten aus geplanten Rezepten stehen automatisch hier. Eigenes fügst du unten hinzu.</p>
            </div>
          )}
          {groups.map((group) => (
            <section key={group.aisle}>
              <h2 className="abschnitt">{group.aisle}</h2>
              <ul>{group.items.map((item) => <Row key={item.id} item={item} />)}</ul>
            </section>
          ))}
          {items.some((item) => offersUrl(item.name)) && (
            <p className="leise">„Angebote“ öffnet die Seite von kaufDA. Deinen Ort stellst du dort ein, diese App gibt ihn nicht weiter.</p>
          )}
          {ownDone.length > 0 && (
            <button className="knopf knopf--text" onClick={async () => {
              const undo = await remove(...ownDone.map((item): ['shopping', ShoppingItem] => ['shopping', item]))
              notify('Eigene Einträge gelöscht', undo)
            }}>Abgehakte eigene Einträge löschen</button>
          )}
        </div>
      )}
      <div className="fussleiste"><button className="knopf knopf--zweit" onClick={() => setAdding(true)}><Plus />Etwas hinzufügen</button></div>
      {adding && <Sheet title="Etwas hinzufügen" onClose={() => setAdding(false)}><AddForm /></Sheet>}
    </>
  )
}

function Row({ item }: { item: ShoppingItem }) {
  const url = offersUrl(item.name)
  const rest = restOf(item)
  // Der Haken reagiert sofort, gespeichert wird einen Moment später.
  const [checked, setChecked] = useState(item.checked)
  useEffect(() => setChecked(item.checked), [item])
  return (
    <li className={checked ? 'ist-da' : ''}>
      <label>
        <input type="checkbox" className="haken" checked={checked} onChange={() => { setChecked(!checked); void toggleItem(item) }} />
        <IngredientPicture name={item.name} />
        <span>
          <span className="name">{item.name}</span>
          {rest !== undefined && <span className="zahl">{neededText(rest, item.unit)}</span>}
          {!item.checked && !!item.checkedAmount && <span className="leise"> fehlen noch</span>}
        </span>
      </label>
      {url && !checked && (
        <a className="knopf knopf--text knopf--klein" href={url} target="_blank" rel="noopener noreferrer" aria-label={`Angebote für ${item.name} bei kaufDA öffnen`}>
          Angebote<ExternalLink size={18} />
        </a>
      )}
    </li>
  )
}

/** Bleibt offen, damit man mehreres nacheinander eintragen kann. */
function AddForm() {
  const [name, setName] = useState('')
  const [added, setAdded] = useState<string[]>([])
  const [busy, submit] = useSubmit(async () => {
    if (!name.trim()) return
    await addShoppingItem(name.trim())
    setAdded([...added, name.trim()])
    setName('')
  })
  return (
    <form className="stapel" onSubmit={submit}>
      <Field label="Was brauchst du?" placeholder="Zum Beispiel 2 Packungen Milch" data-fokus value={name} onChange={setName} maxLength={120} />
      {added.length > 0 && <p className="leise" role="status">Steht auf der Liste: {added.join(', ')}</p>}
      <button className="knopf" disabled={busy || !name.trim()}>Hinzufügen</button>
    </form>
  )
}
