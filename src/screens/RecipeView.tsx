import { CalendarDays, ChevronLeft, ExternalLink, Minus, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { ingredientSums, recipePerServing } from '../data/nutrition'
import type { Food, Id, MainNutrient, NutrientSums, Recipe } from '../data/types'
import { amountText, duration, grams, kcalText, known, NUTRIENT_NAME, number, portions, roughText, totalMinutes } from '../format'
import { useLibrary, useToday } from '../live'
import { back, Link } from '../router'
import { Photo, RoundButton, Warning } from '../ui'
import { gap } from './IngredientEditor'
import { IngredientPicture } from './IngredientPicture'
import { FavoriteButton } from './Recipes'
import { PlanSheet, RecipeLogSheet } from './sheets'

export function RecipeView({ id }: { id: string }) {
  const { byId, foods } = useLibrary()
  const today = useToday()
  const [sheet, setSheet] = useState<'log' | 'plan'>()
  const recipe = byId.get(id)
  if (!recipe) {
    return (
      <div className="kopf leer">
        <h1 className="titel">Dieses Rezept gibt es nicht mehr</h1>
        <Link to="rezepte" className="knopf">Zu den Rezepten</Link>
      </div>
    )
  }
  const sums = recipePerServing(recipe, foods)
  const minutes = totalMinutes(recipe)
  return (
    <>
      <div className="aufmacher">
        <Photo recipe={recipe} grows className={recipe.imageId ? 'foto--rezept' : 'foto--rezept foto--niedrig'} />
        <div className="auf-foto">
          <RoundButton label="Zurück" className="rundknopf--foto" onClick={() => back('rezepte')}><ChevronLeft /></RoundButton>
          <span className="zeile eng">
            <Link to={`rezept/${id}/bearbeiten`} className="rundknopf rundknopf--foto" aria-label="Bearbeiten"><Pencil size={22} /></Link>
            <FavoriteButton recipe={recipe} className="rundknopf--foto" />
          </span>
        </div>
        <h1 className="titel">{recipe.title}</h1>
        <dl className="kennzahlen">
          {minutes > 0 && <div><dd className="zahl">{duration(minutes)}</dd><dt className="leise">gesamt</dt></div>}
          <div><dd className="zahl">{roughText(sums.kcal, number)}</dd><dt className="leise">kcal pro Portion</dt></div>
          <div><dd className="zahl">{roughText(sums.protein, grams)}</dd><dt className="leise">Eiweiß</dt></div>
        </dl>
        {recipe.nutritionFrom === 'source' && Object.values(sums).some((sum) => sum?.estimated) && <Warning>Nährwerte geschätzt</Warning>}
      </div>
      <div className="inhalt">
        {recipe.status === 'draft' && !recipe.ingredients.length ? (
          <section className="stapel">
            <p>Von diesem Rezept ist bisher nur der Link gespeichert.</p>
            <Link to={`rezept-import/${id}`} className="knopf knopf--zweit">Rezept ergänzen</Link>
          </section>
        ) : <Ingredients key={recipe.servings} recipe={recipe} foods={foods} />}
        {recipe.steps.length > 0 && (
          <section className="stapel">
            <h2 className="abschnitt">Zubereitung</h2>
            <ol className="stapel">
              {recipe.steps.map((step, i) => <li className="schritt" key={step.id}><b aria-hidden="true">{i + 1}</b><p>{step.text}</p></li>)}
            </ol>
          </section>
        )}
        {recipe.note && <section className="stapel"><h2 className="abschnitt">Notiz</h2><p className="notiz">{recipe.note}</p></section>}
        {Object.values(sums).some((sum) => known(sum)) && <NutritionTable recipe={recipe} foods={foods} sums={sums} />}
        {recipe.source.url && /^https?:/i.test(recipe.source.url) && (
          <section>
            <a className="knopf knopf--text knopf--klein" href={recipe.source.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={20} />{recipe.source.kind === 'instagram' ? 'Beitrag bei Instagram öffnen' : 'Originalseite öffnen'}
            </a>
          </section>
        )}
      </div>
      <div className="fussleiste">
        <button className="knopf" onClick={() => setSheet('log')}><Plus />Eintragen</button>
        <button className="knopf knopf--zweit" onClick={() => setSheet('plan')}><CalendarDays size={22} />Einplanen</button>
      </div>
      {sheet === 'log' && <RecipeLogSheet recipe={recipe} day={today} onClose={() => setSheet(undefined)} />}
      {sheet === 'plan' && <PlanSheet recipe={recipe} onClose={() => setSheet(undefined)} />}
    </>
  )
}

/** Zutaten mit Bild, Menge und Kalorien. Die Portionen ändern nur die Anzeige, nicht das Rezept. */
function Ingredients({ recipe, foods }: { recipe: Recipe; foods: Map<Id, Food> }) {
  const [servings, setServings] = useState(recipe.servings)
  if (!recipe.ingredients.length) {
    return (
      <section className="stapel">
        <h2 className="abschnitt">Zutaten</h2>
        <p className="leise">Hier stehen noch keine Zutaten. Trägst du sie ein, rechnet die App die Kalorien aus und passt die Mengen an die Portionen an.</p>
        <Link to={`rezept/${recipe.id}/bearbeiten`} className="knopf knopf--zweit"><Plus size={21} />Zutaten eintragen</Link>
      </section>
    )
  }
  const factor = servings / recipe.servings
  return (
    <section className="stapel eng">
      <div className="zwischen mittig">
        <h2 className="abschnitt">Zutaten</h2>
        <div className="portionen">
          <button type="button" aria-label="Weniger Portionen" disabled={servings <= 1} onClick={() => setServings(Math.max(1, servings - 1))}><Minus /></button>
          <output>{portions(servings)}</output>
          <button type="button" aria-label="Mehr Portionen" disabled={servings >= 50} onClick={() => setServings(servings + 1)}><Plus /></button>
        </div>
      </div>
      <ul className="zutaten">
        {recipe.ingredients.map((ingredient, i) => {
          const scaled = { ...ingredient, baseAmount: ingredient.baseAmount && ingredient.baseAmount * factor }
          return (
            <li key={ingredient.id}>
              {ingredient.group && ingredient.group !== recipe.ingredients[i - 1]?.group && <h3 className="karten-titel">{ingredient.group}</h3>}
              <div className="zutat">
                <IngredientPicture name={ingredient.name} />
                <span className="zutat-text">
                  <span>{ingredient.name}</span>
                  {(ingredient.note || recipe.nutritionFrom === 'ingredients') && <span className="leise">
                    {[ingredient.note, recipe.nutritionFrom === 'ingredients' && !ingredient.ignoreNutrition && (gap(ingredient, foods) ?? kcalText(ingredientSums(scaled, foods)))].filter(Boolean).join(', ')}
                  </span>}
                </span>
                <b className="zahl klein">{amountText(ingredient, factor)}</b>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

const TABLE: MainNutrient[] = ['kcal', 'fat', 'saturatedFat', 'carbs', 'sugar', 'fiber', 'protein', 'salt']

function NutritionTable({ recipe, foods, sums }: { recipe: Recipe; foods: Map<Id, Food>; sums: NutrientSums }) {
  const calculated = recipe.nutritionFrom === 'ingredients'
  const gaps = calculated ? recipe.ingredients.filter((ingredient) => gap(ingredient, foods)) : []
  const bls = calculated && recipe.ingredients.some((ingredient) => foods.get(ingredient.foodId ?? '')?.source.kind === 'bls')
  return (
    <section className="stapel eng">
      <h2 className="abschnitt">Nährwerte pro Portion</h2>
      <dl className="wertliste">
        {TABLE.map((key) => <div key={key}><dt>{NUTRIENT_NAME[key]}</dt><dd>{roughText(sums[key], key === 'kcal' ? (value) => `${number(value)}\u00a0kcal` : grams)}</dd></div>)}
      </dl>
      {gaps.length > 0 && <p className="leise">Nicht eingerechnet: {gaps.map(({ name }) => name).join(', ')}. Die echten Werte liegen deshalb höher.</p>}
      <p className="leise">
        {!calculated ? 'Von dir oder der Rezeptquelle angegeben.'
          : `Berechnet aus den Zutaten${sums.kcal?.estimated ? '. „ca.“ steht dort, wo ein Gewicht geschätzt ist, zum Beispiel bei „1 Zwiebel“' : ''}.`}
        {bls && ' Durchschnittswerte aus dem Bundeslebensmittelschlüssel 4.0, Max Rubner-Institut.'}
      </p>
    </section>
  )
}
