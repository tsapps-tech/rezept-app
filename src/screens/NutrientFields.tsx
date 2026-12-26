import type { MainNutrient, Nutrients } from '../data/types'
import { inputText, NUTRIENT_NAME } from '../format'
import { checkNumber, Field } from '../ui'

const FIRST: MainNutrient[] = ['kcal', 'protein', 'carbs', 'fat']
const MORE: MainNutrient[] = ['sugar', 'saturatedFat', 'fiber', 'salt']
const ALL = [...FIRST, ...MORE]

export interface NutrientForm { texts: Partial<Record<MainNutrient, string>>; estimated: boolean }

export const emptyForm: NutrientForm = { texts: {}, estimated: false }

export function toForm(values: Partial<Record<string, { amount: number }>>, estimated: boolean): NutrientForm {
  return { texts: Object.fromEntries(ALL.map((key) => [key, inputText(values[key]?.amount)])), estimated }
}

/** null, solange eine Eingabe ungültig ist. Leere Felder fehlen im Ergebnis und gelten als unbekannt. */
export function readForm({ texts, estimated }: NutrientForm): Nutrients | null {
  const nutrients: Nutrients = {}
  for (const key of ALL) {
    const { value, error } = checkNumber(texts[key] ?? '')
    if (error) return null
    if (value !== undefined) nutrients[key] = { amount: value, quality: estimated ? 'estimated' : 'stated' }
  }
  return nutrients
}

export function NutrientFields({ form, onChange }: { form: NutrientForm; onChange: (form: NutrientForm) => void }) {
  const field = (key: MainNutrient) => (
    <Field
      key={key} decimal label={NUTRIENT_NAME[key]!} unit={key === 'kcal' ? 'kcal' : 'g'} value={form.texts[key] ?? ''}
      error={checkNumber(form.texts[key] ?? '').error}
      onChange={(text) => onChange({ ...form, texts: { ...form.texts, [key]: text } })}
    />
  )
  return (
    <>
      <div className="zwei">{FIRST.map(field)}</div>
      <details open={MORE.some((key) => form.texts[key])}>
        <summary>Weitere Nährwerte</summary>
        <div className="zwei">{MORE.map(field)}</div>
      </details>
      <label className="ankreuzen">
        <input type="checkbox" className="haken" checked={form.estimated} onChange={(event) => onChange({ ...form, estimated: event.target.checked })} />
        Die Werte sind geschätzt
      </label>
      <p className="leise">Was du nicht weißt, lässt du leer. Es zählt dann als fehlend und nicht als 0.</p>
    </>
  )
}
