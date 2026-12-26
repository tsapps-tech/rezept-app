import { CalendarDays, ChevronLeft, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { recipePerServing } from '../data/nutrition'
import { duration, grams, known, number, portions, sumText, totalMinutes } from '../format'
import { useLibrary, useToday } from '../live'
import { back, Link } from '../router'
import { Photo, RoundButton, Warning } from '../ui'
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
          <div><dd className="zahl">{known(sums.kcal) ? number(sums.kcal!.amount) : '–'}</dd><dt className="leise">kcal pro Portion</dt></div>
          <div><dd className="zahl">{sumText(sums.protein, grams)}</dd><dt className="leise">Eiweiß</dt></div>
        </dl>
        {Object.values(sums).some((sum) => sum?.estimated) && <Warning>Nährwerte geschätzt</Warning>}
      </div>
      <div className="inhalt">
        <section className="stapel">
          <h2 className="abschnitt">{portions(recipe.servings)}</h2>
          {recipe.note && <p className="notiz">{recipe.note}</p>}
          <p className="leise">Zutaten und Zubereitung lassen sich noch nicht erfassen. Sie kommen im nächsten Ausbauschritt der App dazu.</p>
        </section>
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
