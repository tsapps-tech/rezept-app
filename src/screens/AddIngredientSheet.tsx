import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { findEntry } from '../data/catalog'
import { parseAmount, unitText } from '../data/ingredients'
import type { Bls } from '../data/matching'
import { ingredientSums } from '../data/nutrition'
import { toIngredient, unitsFor, type Suggestion } from '../data/suggest'
import type { Food, Id, Ingredient, Recipe } from '../data/types'
import { amountText, inputText, kcalText, known } from '../format'
import { Field, notify, Sheet, useCloseSheet } from '../ui'
import { FoodPicker, foodKcal, OwnFoodForm, type Typed } from './FoodPicker'
import { IngredientPicture } from './IngredientPicture'

/** Eingabeblatt außerhalb des Rezeptformulars. Sonst würde ein Knopf darin gleich das ganze Rezept speichern. */
export const OuterSheet = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => createPortal(
  <div onSubmit={(event) => event.stopPropagation()}><Sheet title={title} onClose={onClose}>{children}</Sheet></div>,
  document.body,
)

interface Props {
  foods: Map<Id, Food>
  recipes: Recipe[]
  bls: Bls | null | undefined
  group?: string
  groups: string[]
  onGroup: (group: string | undefined) => void
  onAdd: (ingredient: Ingredient, food?: Food) => void
}

export const AddIngredientSheet = ({ onClose, ...props }: Props & { onClose: () => void }) =>
  <OuterSheet title="Zutat hinzufügen" onClose={onClose}><AddIngredient {...props} /></OuterSheet>

type View = { step: 'pick' } | { step: 'own'; name: string } | { step: 'amount'; choice: Suggestion; typed: Typed }

/** Bleibt nach dem Hinzufügen offen, damit sich mehrere Zutaten hintereinander wählen lassen. */
function AddIngredient({ foods, recipes, bls, group, groups, onGroup, onAdd }: Props) {
  const close = useCloseSheet()
  const [view, setView] = useState<View>({ step: 'pick' })
  const [count, setCount] = useState(0)

  function add(ingredient: Ingredient, food?: Food) {
    onAdd(ingredient, food)
    setCount(count + 1)
    notify(`${[amountText(ingredient), ingredient.name].filter(Boolean).join(' ')} hinzugefügt`)
    setView({ step: 'pick' })
  }
  if (view.step === 'own') {
    return <OwnFoodForm
      name={view.name} onBack={() => setView({ step: 'pick' })}
      onSave={(food) => setView({ step: 'amount', typed: {}, choice: { key: food.id, name: food.name, food, own: true } })}
    />
  }
  if (view.step === 'amount') {
    return <AmountForm {...view} group={group} groups={groups} onGroup={onGroup} onAdd={add} onBack={() => setView({ step: 'pick' })} />
  }
  return (
    <FoodPicker
      foods={foods} recipes={recipes} bls={bls} onOwn={(name) => setView({ step: 'own', name })}
      onPick={(choice, typed) => setView({ step: 'amount', choice, typed })}
    >
      {count > 0 && <button type="button" className="knopf" onClick={() => close()}>Fertig</button>}
    </FoodPicker>
  )
}

function AmountForm({ choice, typed, group, groups, onGroup, onAdd, onBack }: {
  choice: Suggestion; typed: Typed; group?: string; groups: string[]; onGroup: Props['onGroup']; onAdd: Props['onAdd']; onBack: () => void
}) {
  const units = unitsFor(choice)
  const [amount, setAmount] = useState(() => [typed.amount, typed.amountMax].filter((value) => value !== undefined).map(inputText).join('-'))
  const [unit, setUnit] = useState(() => {
    const wanted = typed.unit ?? (typed.amount !== undefined ? 'Stück' : undefined)
    return wanted && units.includes(wanted) ? wanted : units[0]
  })
  const read = amount.trim() ? parseAmount(amount) : {}
  const error = amount.trim() && read.amount === undefined ? 'Gib eine Menge ein, zum Beispiel 200 oder 1/2.' : undefined
  const ingredient = toIngredient(choice, read.amount, read.amountMax, unit, { group })
  const sums = choice.food && ingredientSums(ingredient, new Map([[choice.food.id, choice.food]]))
  // Nur Würzmittel dürfen ohne Menge bleiben, bei allem anderen fehlten sonst die Kalorien.
  const free = !choice.food || findEntry(choice.name)?.seasoning
  const valid = !error && (read.amount !== undefined || free)
  return (
    <form className="stapel" onSubmit={(event) => { event.preventDefault(); if (valid) onAdd(ingredient, choice.food) }}>
      <div className="zutat">
        <IngredientPicture name={choice.name} />
        <span className="zutat-text"><b>{choice.name}</b><span className="leise">{choice.food ? foodKcal(choice.food) : 'Gewürz, zählt bei den Kalorien nicht mit'}</span></span>
      </div>
      <Field
        label="Menge" data-fokus autoFocus value={amount} onChange={setAmount} error={error} maxLength={12} className="gross"
        placeholder={free ? 'nach Geschmack' : ''} inputMode="decimal" unit={unitText(unit, read.amount ?? 1)}
      />
      <div className="einheiten" role="group" aria-label="Einheit">
        {units.map((entry) => <button type="button" key={entry} aria-pressed={entry === unit} onClick={() => setUnit(entry)}>{entry}</button>)}
      </div>
      {read.amount !== undefined && sums && known(sums.kcal) && <p>
        <b className="zahl">{kcalText(sums)}</b>
        {ingredient.baseAmountEstimated && <span className="leise"> bei etwa {inputText(ingredient.baseAmount)}&nbsp;{choice.food!.per100}</span>}
      </p>}
      <details open={!!group}>
        <summary>Abschnitt im Rezept</summary>
        <Field label="Abschnitt" placeholder="Zum Beispiel Für die Soße" value={group ?? ''} onChange={(text) => onGroup(text || undefined)} maxLength={60} list="abschnitte-neu" />
        <datalist id="abschnitte-neu">{groups.map((entry) => <option key={entry} value={entry} />)}</datalist>
      </details>
      <button className="knopf" disabled={!valid}>Hinzufügen</button>
      <button type="button" className="knopf knopf--text" onClick={onBack}>Zurück zur Auswahl</button>
    </form>
  )
}

export const PasteSheet = ({ onClose, onAdd }: { onClose: () => void; onAdd: (text: string) => void }) =>
  <OuterSheet title="Liste einfügen" onClose={onClose}><PasteForm onAdd={onAdd} /></OuterSheet>

function PasteForm({ onAdd }: { onAdd: (text: string) => void }) {
  const close = useCloseSheet()
  const [text, setText] = useState('')
  return (
    <form className="stapel" onSubmit={(event) => { event.preventDefault(); onAdd(text); close() }}>
      <div className="feld">
        <label htmlFor="zutatenliste">Zutatenliste, eine Zutat pro Zeile</label>
        <textarea id="zutatenliste" rows={9} data-fokus value={text} onChange={(event) => setText(event.target.value)} placeholder={'200 g Nudeln\n1 Zwiebel\n\nFür die Soße:\n2 EL Olivenöl'} />
      </div>
      <p className="leise">Die App ordnet jeder Zeile das passende Lebensmittel zu. Was sie nicht findet, kannst du danach selbst zuordnen.</p>
      <button className="knopf" disabled={!text.trim()}>Übernehmen</button>
    </form>
  )
}
