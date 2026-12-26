import { ArrowUp, ChevronRight, ClipboardPaste, Plus, X } from 'lucide-react'
import { useEffect, useState, type ClipboardEvent } from 'react'
import { isSeasoning } from '../data/catalog'
import { parseIngredients } from '../data/ingredients'
import { findFood, loadBls, withFood, type Bls } from '../data/matching'
import { ingredientSums } from '../data/nutrition'
import type { Food, Id, Ingredient, Recipe, Step } from '../data/types'
import { amountText, kcalText, known, number } from '../format'
import { useLibrary } from '../live'
import { RoundButton } from '../ui'
import { AddIngredientSheet, PasteSheet } from './AddIngredientSheet'
import { IngredientPicture } from './IngredientPicture'
import { IngredientSheet } from './IngredientSheet'

/** Lädt die Lebensmitteldaten. undefined: lädt noch, null: nicht verfügbar. */
export function useBls(): Bls | null | undefined {
  const [bls, setBls] = useState<Bls | null>()
  useEffect(() => {
    let active = true
    loadBls().then((data) => { if (active) setBls(data) }, () => { if (active) setBls(null) })
    return () => { active = false }
  }, [])
  return bls
}

/** Verknüpft offene Zutaten mit Lebensmitteln und sammelt dabei neu verwendete Lebensmittel. */
export function linkAll(list: Ingredient[], foods: Map<Id, Food>, recipes: Recipe[], bls: Bls | null | undefined) {
  const known = new Map(foods)
  const linked = list.map((ingredient) => {
    if (ingredient.foodId || ingredient.ignoreNutrition) return ingredient
    const food = findFood(ingredient.name, known, recipes, bls ?? undefined)
    if (!food) return ingredient
    known.set(food.id, food)
    return withFood(ingredient, food)
  })
  return { linked, foods: known }
}

/** Warum eine Zutat nicht mitgerechnet wird. undefined, wenn alles bekannt ist. */
export function gap(ingredient: Ingredient, foods: Map<Id, Food>): string | undefined {
  if (ingredient.ignoreNutrition) return undefined
  if (!foods.has(ingredient.foodId ?? '')) return 'Nährwerte fehlen'
  if (known(ingredientSums(ingredient, foods).kcal)) return undefined
  return ingredient.amount === undefined ? 'Menge fehlt' : ingredient.baseAmount === undefined ? 'Gewicht fehlt' : 'Kalorien fehlen'
}

function rowInfo(ingredient: Ingredient, foods: Map<Id, Food>): string {
  if (ingredient.ignoreNutrition) return 'zählt nicht mit'
  const food = foods.get(ingredient.foodId ?? '')!
  const weight = ingredient.baseAmount !== undefined && ingredient.baseAmountEstimated && `etwa ${number(ingredient.baseAmount, ingredient.baseAmount < 10 ? 1 : 0)}\u00a0${food.per100}`
  return [weight, kcalText(ingredientSums(ingredient, foods))].filter(Boolean).join(', ')
}

export function IngredientEditor({ list, foods, bls, onChange }: {
  list: Ingredient[]; foods: Map<Id, Food>; bls: Bls | null | undefined
  onChange: (list: Ingredient[], foods: Map<Id, Food>) => void
}) {
  const { recipes } = useLibrary()
  const [adding, setAdding] = useState<'pick' | 'paste'>()
  const [group, setGroup] = useState<string | undefined>(list.at(-1)?.group)
  const [open, setOpen] = useState<Id>()
  const [assign, setAssign] = useState(false)
  const current = list.find((ingredient) => ingredient.id === open)

  function addLines(lines: string) {
    const added = parseIngredients(lines).map((item) => ({ ...item, group: item.group ?? group }))
    if (!added.length) return
    const result = linkAll(added, foods, recipes, bls)
    setGroup(added.at(-1)!.group)
    onChange([...list, ...result.linked], result.foods)
  }
  const move = (from: number, to: number) => {
    const next = [...list]
    next.splice(to, 0, ...next.splice(from, 1))
    onChange(next, foods)
  }
  const index = current ? list.indexOf(current) : -1
  const seasonings = list.filter((ingredient) => isSeasoning(ingredient) && gap(ingredient, foods))

  const unknown = list.filter((ingredient) => !ingredient.ignoreNutrition && !isSeasoning(ingredient) && !foods.has(ingredient.foodId ?? ''))
  const groups = [...new Set(list.flatMap((entry) => entry.group ?? []))]
  const withNew = (food: Food | undefined) => (food ? new Map(foods).set(food.id, food) : foods)

  return (
    <>
      {list.length > 0 && <ul className="zutaten">
        {list.map((ingredient, i) => {
          const missing = gap(ingredient, foods)
          return (
            <li key={ingredient.id}>
              {ingredient.group && ingredient.group !== list[i - 1]?.group && <h3 className="karten-titel">{ingredient.group}</h3>}
              <button type="button" className="zutat" onClick={() => setOpen(ingredient.id)}>
                <IngredientPicture name={ingredient.name} />
                <span className="zutat-text">
                  <span><b>{amountText(ingredient)}</b> {ingredient.name}</span>
                  <span className={missing ? 'leise offen' : 'leise'}>{missing ?? rowInfo(ingredient, foods)}</span>
                </span>
                <ChevronRight size={20} />
              </button>
            </li>
          )
        })}
      </ul>}
      {unknown.length > 0 && bls !== undefined && (
        <div className="erinnerung">
          <span>{unknown.length === 1 ? `Für „${unknown[0].name}“ sind` : `Für ${unknown.length} Zutaten sind`} noch keine Nährwerte hinterlegt.</span>
          <button type="button" className="knopf knopf--text" onClick={() => { setAssign(true); setOpen(unknown[0].id) }}>Zuordnen</button>
        </div>
      )}
      {seasonings.length > 0 && (
        <div className="erinnerung">
          <span>{seasonings.map(({ name }) => name).join(', ')}: macht bei den Kalorien kaum etwas aus.</span>
          <button type="button" className="knopf knopf--text" onClick={() => onChange(list.map((entry) => (seasonings.includes(entry) ? { ...entry, ignoreNutrition: true } : entry)), foods)}>Nicht mitzählen</button>
        </div>
      )}
      <div className="stapel eng">
        <button type="button" className="knopf knopf--zweit" onClick={() => setAdding('pick')}><Plus size={21} />Zutat hinzufügen</button>
        <button type="button" className="knopf knopf--text" onClick={() => setAdding('paste')}><ClipboardPaste size={20} />Ganze Liste einfügen</button>
      </div>
      {adding === 'pick' && (
        <AddIngredientSheet
          foods={foods} recipes={recipes} bls={bls} group={group} groups={groups} onGroup={setGroup} onClose={() => setAdding(undefined)}
          onAdd={(ingredient, food) => onChange([...list, { ...ingredient, group: ingredient.group?.trim() || undefined }], withNew(food))}
        />
      )}
      {adding === 'paste' && <PasteSheet onAdd={addLines} onClose={() => setAdding(undefined)} />}
      {current && (
        <IngredientSheet
          key={current.id} ingredient={current} foods={foods} recipes={recipes} bls={bls} assign={assign}
          groups={groups} onClose={() => { setOpen(undefined); setAssign(false) }}
          onMove={{ up: index > 0 ? () => move(index, index - 1) : undefined, down: index < list.length - 1 ? () => move(index, index + 1) : undefined }}
          onChange={(changed, food) => onChange(
            changed ? list.map((entry) => (entry.id === current.id ? changed : entry)) : list.filter((entry) => entry.id !== current.id),
            withNew(food),
          )}
        />
      )}
    </>
  )
}

const newStep = (text = ''): Step => ({ id: crypto.randomUUID(), text, ingredientIds: [] })

export function StepEditor({ steps, onChange }: { steps: Step[]; onChange: (steps: Step[]) => void }) {
  const [added, setAdded] = useState<Id>()
  const change = (id: Id, text: string) => onChange(steps.map((step) => (step.id === id ? { ...step, text } : step)))
  function paste(event: ClipboardEvent<HTMLTextAreaElement>, i: number) {
    const lines = event.clipboardData.getData('text').split(/\r?\n/).map((line) => line.replace(/^\s*(?:schritt\s*)?\d+\s*[.):]\s*/i, '').trim()).filter(Boolean)
    if (steps[i].text.trim() || lines.length < 2) return
    event.preventDefault()
    onChange([...steps.slice(0, i), ...lines.map(newStep), ...steps.slice(i + 1)])
  }
  return (
    <>
      {steps.map((step, i) => (
        <div className="schritt" key={step.id}>
          <b aria-hidden="true">{i + 1}</b>
          <div className="feld">
            <textarea
              className="wachsend" rows={3} aria-label={`Schritt ${i + 1}`} value={step.text} autoFocus={step.id === added}
              onChange={(event) => change(step.id, event.target.value)} onPaste={(event) => paste(event, i)}
            />
          </div>
          <span className="stapel eng">
            <RoundButton label={`Schritt ${i + 1} entfernen`} onClick={() => onChange(steps.filter((other) => other !== step))}><X size={20} /></RoundButton>
            {i > 0 && <RoundButton
              label={`Schritt ${i + 1} nach oben`}
              onClick={() => onChange([...steps.slice(0, i - 1), step, steps[i - 1], ...steps.slice(i + 1)])}
            ><ArrowUp size={20} /></RoundButton>}
          </span>
        </div>
      ))}
      <button type="button" className="knopf knopf--zweit" onClick={() => { const step = newStep(); setAdded(step.id); onChange([...steps, step]) }}><Plus size={21} />Schritt hinzufügen</button>
    </>
  )
}
