import { Plus, Search } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { GROUPS } from '../data/catalog'
import { parseIngredient } from '../data/ingredients'
import type { Bls } from '../data/matching'
import { newBase } from '../data/store'
import { inGroup, oftenUsed, suggest, type Suggestion } from '../data/suggest'
import type { BaseUnit, Food, Id, Ingredient, Recipe } from '../data/types'
import { kcal } from '../format'
import { Choice, Field } from '../ui'
import { IngredientPicture } from './IngredientPicture'
import { emptyForm, NutrientFields, readForm, toForm } from './NutrientFields'

export const foodKcal = (food: Food) =>
  food.nutrients.kcal ? `${kcal(food.nutrients.kcal.amount)} je 100\u00a0${food.per100}` : 'Kalorien unbekannt'

export type Typed = Pick<Ingredient, 'amount' | 'amountMax' | 'unit'>

/** Auswahl aus den hinterlegten Lebensmitteln: Gruppen zum Durchblättern oder Suche. „200 g Nudeln“ versteht die Suche auch. */
export function FoodPicker({ start = '', foods, recipes, bls, onPick, onOwn, children }: {
  start?: string; foods: Map<Id, Food>; recipes: Recipe[]; bls: Bls | null | undefined
  onPick: (choice: Suggestion, typed: Typed) => void; onOwn: (name: string) => void; children?: ReactNode
}) {
  const [text, setText] = useState(start)
  const often = useMemo(() => oftenUsed(recipes, foods), [recipes, foods])
  const [group, setGroup] = useState(often.length ? 'Oft verwendet' : GROUPS[0])
  const read = parseIngredient(text)
  // Solange erst eine Menge dasteht, gibt es noch nichts zu suchen.
  const name = /\p{L}/u.test(read.name) && !(read.amount === undefined && /^\d/.test(read.name)) ? read.name : ''
  const list = useMemo(
    () => (name ? suggest(name, foods, bls ?? undefined) : group === 'Oft verwendet' ? often : inGroup(group, foods, bls ?? undefined)),
    [name, group, foods, bls, often],
  )
  const hint = bls === undefined ? 'Lebensmittel werden geladen …'
    : bls === null ? 'Die Lebensmitteldaten sind gerade nicht verfügbar. Öffne die App einmal mit Internet oder leg das Lebensmittel selbst an.'
      : name && !list.length ? `„${name}“ ist nicht hinterlegt. Versuch ein kürzeres Wort oder leg es mit den Werten von der Packung selbst an.` : undefined
  return (
    <div className="stapel eng auswahl-liste">
      <label className="suche"><Search size={20} />
        <input
          type="search" aria-label="Zutat suchen" placeholder="Suchen, zum Beispiel 200 g Nudeln" value={text} enterKeyHint="search"
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      {!name && <div className="reiter" role="tablist">
        {[...(often.length ? ['Oft verwendet'] : []), ...GROUPS].map((entry) => (
          <button type="button" key={entry} role="tab" aria-selected={entry === group} onClick={() => setGroup(entry)}>{entry}</button>
        ))}
      </div>}
      <ul className="zutaten">
        {hint && <li>{hint}</li>}
        {list.map((choice) => (
          <li key={choice.key}>
            <button type="button" className="zutat" onClick={() => onPick(choice, name ? read : {})}>
              <IngredientPicture name={choice.name} />
              <span className="zutat-text">
                <span>{choice.name}</span>
                <span className="leise">{!choice.food ? 'Gewürz, zählt bei den Kalorien nicht mit' : `${foodKcal(choice.food)}${choice.own ? ', eigenes Lebensmittel' : ''}`}</span>
              </span>
              <Plus size={22} />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="knopf knopf--zweit" onClick={() => onOwn(name)}><Plus size={21} />Eigenes Lebensmittel anlegen</button>
      {children}
    </div>
  )
}

/** Werte von der Packung. Ohne Kalorien geht es nicht, sonst ließe sich damit nichts berechnen. */
export function OwnFoodForm({ food, name: startName, onSave, onBack }: { food?: Food; name: string; onSave: (food: Food) => void; onBack: () => void }) {
  const [name, setName] = useState(food?.name ?? startName)
  const [per100, setPer100] = useState<BaseUnit>(food?.per100 ?? 'g')
  const [form, setForm] = useState(() => (food
    ? toForm(food.nutrients, Object.values(food.nutrients).some((value) => value?.quality === 'estimated')) : emptyForm))
  const nutrients = readForm(form)
  const valid = name.trim() && nutrients?.kcal
  return (
    <form className="stapel" onSubmit={(event) => {
      event.preventDefault()
      if (!valid) return
      onSave({
        ...(food ?? { ...newBase(), portions: [], source: { kind: 'own' }, edited: false, favorite: false }),
        name: name.trim(), per100, nutrients,
      })
    }}>
      <p>Die Werte stehen auf der Packung in der Nährwerttabelle. Die Kalorien brauchst du mindestens.</p>
      <Field label="Name" value={name} onChange={setName} maxLength={120} />
      <Choice<BaseUnit> label="Werte gelten je" value={per100} options={[['g', 'je 100 g'], ['ml', 'je 100 ml']]} onChange={setPer100} />
      <NutrientFields form={form} onChange={setForm} />
      <button className="knopf" disabled={!valid}>Lebensmittel übernehmen</button>
      <button type="button" className="knopf knopf--text" onClick={onBack}>Zurück</button>
    </form>
  )
}
