import { ArrowDown, ArrowUp, ChevronRight, CircleAlert, Pencil } from 'lucide-react'
import { useState } from 'react'
import { plain } from '../data/catalog'
import { parseAmount, UNIT_CHOICES } from '../data/ingredients'
import { findFood, weigh, withFood, type Bls } from '../data/matching'
import { ingredientSums } from '../data/nutrition'
import type { Food, Id, Ingredient, Recipe } from '../data/types'
import { amountText, inputText, kcalText, known } from '../format'
import { checkNumber, Field, useCloseSheet } from '../ui'
import { OuterSheet } from './AddIngredientSheet'
import { foodKcal, FoodPicker, OwnFoodForm } from './FoodPicker'

interface Props {
  ingredient: Ingredient
  /** Gespeicherte und in diesem Rezept neu verwendete Lebensmittel */
  foods: Map<Id, Food>
  recipes: Recipe[]
  bls: Bls | null | undefined
  /** Öffnet gleich die Auswahl, um ein Lebensmittel zuzuordnen. */
  assign?: boolean
  groups: string[]
  onClose: () => void
  /** Ohne Zutat wird sie entfernt. */
  onChange: (ingredient: Ingredient | undefined, food?: Food) => void
  onMove?: { up?: () => void; down?: () => void }
}

export const IngredientSheet = (props: Props) =>
  <OuterSheet title="Zutat" onClose={props.onClose}><IngredientForm {...props} /></OuterSheet>

function IngredientForm({ ingredient, foods: saved, recipes, bls, groups, assign, onChange, onMove }: Props) {
  const close = useCloseSheet()
  const [name, setName] = useState(ingredient.name)
  const [amount, setAmount] = useState(() => (ingredient.amount === undefined ? ''
    : [ingredient.amount, ingredient.amountMax].filter((value) => value !== undefined).map(inputText).join('-')))
  const [unit, setUnit] = useState(ingredient.unit ?? '')
  const [note, setNote] = useState(ingredient.note ?? '')
  const [group, setGroup] = useState(ingredient.group ?? '')
  const [ignore, setIgnore] = useState(ingredient.ignoreNutrition ?? false)
  const [food, setFood] = useState<Food | undefined>(() => saved.get(ingredient.foodId ?? ''))
  const [view, setView] = useState<'form' | 'search' | { own?: Food; name?: string }>(assign ? 'search' : 'form')

  const read = parseAmount(amount)
  const amountError = amount.trim() && read.amount === undefined ? 'Gib eine Menge ein, zum Beispiel 200 oder 1/2.' : undefined
  const draft: Ingredient = {
    ...ingredient, name: name.trim(), amount: amount.trim() ? read.amount : undefined, amountMax: amount.trim() ? read.amountMax : undefined,
    unit: unit || undefined, note: note.trim() || undefined, group: group.trim() || undefined, ignoreNutrition: ignore || undefined,
  }

  // Selbst eingetragenes Gewicht: gilt für die Menge, zu der es eingegeben wurde, und wächst mit ihr mit.
  const [own, setOwn] = useState<{ text: string; perAmount?: number } | undefined>(() => {
    if (!food || ingredient.baseAmount === undefined) return undefined
    const usual = weigh(ingredient, food)
    if (usual?.amount === ingredient.baseAmount && usual.estimated === !!ingredient.baseAmountEstimated) return undefined
    return { text: inputText(ingredient.baseAmount), perAmount: ingredient.amount && ingredient.baseAmount / ingredient.amount }
  })
  const usual = food && weigh(draft, food)
  const ownWeight = own && checkNumber(own.text, { max: 100000 })
  const weightText = own ? own.text : inputText(usual?.amount)
  const exactUnit = !!usual && !usual.estimated

  function changeAmount(text: string) {
    setAmount(text)
    const next = parseAmount(text).amount
    if (own?.perAmount && next) setOwn({ ...own, text: inputText(own.perAmount * next) })
  }
  function changeName(text: string) {
    setName(text)
    // Ein anderer Name meint ein anderes Lebensmittel. Das alte stehen zu lassen, gäbe unbemerkt falsche Kalorien.
    if (plain(text) !== plain(name)) {
      setFood(plain(text) === plain(ingredient.name) ? saved.get(ingredient.foodId ?? '') : findFood(text, saved, recipes, bls ?? undefined))
      setOwn(undefined)
    }
  }
  /** Ohne Lebensmittel ist es ein Gewürz ohne Nährwerte. */
  const pick = (next: Food | undefined) => { setFood(next); setIgnore(!next); setOwn(undefined); setView('form') }

  if (view === 'search') {
    return (
      <FoodPicker start={name} foods={saved} recipes={recipes} bls={bls} onPick={(choice) => pick(choice.food)} onOwn={(text) => setView({ name: text })}>
        <button type="button" className="knopf knopf--text" onClick={() => setView('form')}>Zurück zur Zutat</button>
      </FoodPicker>
    )
  }
  if (typeof view === 'object') return <OwnFoodForm food={view.own} name={view.name || name} onSave={pick} onBack={() => setView(view.own ? 'form' : 'search')} />

  const linked = withFood(draft, food)
  const result: Ingredient = food && ownWeight?.value !== undefined
    ? { ...linked, baseAmount: ownWeight.value, baseAmountEstimated: undefined } : linked
  // Eine Zutat mit Nährwerten darf sie nicht durch Umbenennen verlieren. Ältere ohne Zuordnung bleiben änderbar.
  const lost = !food && !ignore && saved.has(ingredient.foodId ?? '')
  const valid = name.trim() && !amountError && !ownWeight?.error && !lost
  const sums = food && ingredientSums(result, new Map([[food.id, food]]))

  return (
    <form className="stapel" onSubmit={(event) => {
      event.preventDefault()
      if (!valid) return
      onChange(result, food)
      close()
    }}>
      <Field label="Zutat" value={name} onChange={changeName} maxLength={120} />
      <div className="zwei">
        <Field label="Menge" value={amount} onChange={changeAmount} error={amountError} maxLength={12} placeholder="offen" />
        <div className="feld">
          <label htmlFor="einheit">Einheit</label>
          <div className="kasten">
            <select id="einheit" value={unit} onChange={(event) => { setUnit(event.target.value); setOwn(undefined) }}>
              <option value="">ohne</option>
              {[...new Set([...UNIT_CHOICES, ...(unit ? [unit] : [])])].map((choice) => <option key={choice}>{choice}</option>)}
            </select>
          </div>
        </div>
      </div>
      <Field label="Hinweis" placeholder="Zum Beispiel fein gehackt" value={note} onChange={setNote} maxLength={200} />

      <div className="feld">
        <span>Nährwerte von</span>
        <button type="button" className="kasten lebensmittel" onClick={() => setView('search')}>
          <span className="mahlzeit-text">{food ? <><span>{food.name}</span><span className="leise">{foodKcal(food)}</span></> : <span>Lebensmittel wählen</span>}</span>
          <ChevronRight size={20} />
        </button>
        {lost && <span className="meldung"><CircleAlert size={18} />Für „{name.trim()}“ ist nichts hinterlegt. Wähle ein Lebensmittel aus.</span>}
        {food?.source.kind === 'own' && <button type="button" className="knopf knopf--text knopf--klein" onClick={() => setView({ own: food })}><Pencil size={18} />Werte ändern</button>}
      </div>
      {food && !ignore && !(exactUnit && !own && usual.amount === draft.amount) && (
        <div className="stapel eng">
          <Field
            label="Gewicht" decimal unit={food.per100} value={weightText} error={ownWeight?.error} placeholder="unbekannt"
            onChange={(text) => setOwn(text.trim() ? { text, perAmount: draft.amount && (checkNumber(text).value ?? 0) / draft.amount } : undefined)}
          />
          <p className="leise">
            {own ? 'Dein eigener Wert.' : !usual ? (draft.amount === undefined ? 'Ohne Menge lassen sich die Kalorien nicht berechnen.' : `Für „${amountText(draft)}“ ist kein übliches Gewicht bekannt. Wiege es, dann zählen die Kalorien mit.`)
              : usual.estimated ? 'Geschätzt nach üblichen Küchenwerten. Wenn du es genau wissen willst, wiege nach und trag den Wert ein.' : 'Umgerechnet aus deiner Menge.'}
            {sums && known(sums.kcal) && result.baseAmount !== undefined && ` Ergibt ${kcalText(sums)}.`}
          </p>
        </div>
      )}
      <label className="ankreuzen">
        <input type="checkbox" className="haken" checked={ignore} onChange={(event) => setIgnore(event.target.checked)} />
        Bei den Nährwerten nicht mitzählen
      </label>
      <details open={!!group}>
        <summary>Abschnitt und Reihenfolge</summary>
        <div className="stapel eng">
          <Field label="Abschnitt" placeholder="Zum Beispiel Für die Soße" value={group} onChange={setGroup} maxLength={60} list="abschnitte" />
          <datalist id="abschnitte">{groups.map((entry) => <option key={entry} value={entry} />)}</datalist>
          {onMove && <div className="zwei">
            <button type="button" className="knopf knopf--zweit knopf--klein" disabled={!onMove.up} onClick={onMove.up}><ArrowUp size={20} />Nach oben</button>
            <button type="button" className="knopf knopf--zweit knopf--klein" disabled={!onMove.down} onClick={onMove.down}><ArrowDown size={20} />Nach unten</button>
          </div>}
        </div>
      </details>
      <button className="knopf" disabled={!valid}>Übernehmen</button>
      <button type="button" className="knopf knopf--loeschen" onClick={() => { onChange(undefined); close() }}>Zutat entfernen</button>
    </form>
  )
}
