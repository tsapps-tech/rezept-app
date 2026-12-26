import { ClipboardPaste, Heart, Plus, Search, X } from 'lucide-react'
import { useState } from 'react'
import { recipePerServing } from '../data/nutrition'
import { save } from '../data/store'
import type { Recipe } from '../data/types'
import { duration, kcalText, known, totalMinutes } from '../format'
import { useLibrary } from '../live'
import { startPaste } from '../import/draft'
import { go, Link } from '../router'
import { Photo, RoundButton } from '../ui'

const FILTERS = [
  { name: 'Alle', test: () => true, empty: '' },
  { name: 'Favoriten', test: (r: Recipe) => r.favorite, empty: 'Tippe bei einem Rezept auf das Herz, dann findest du es hier.' },
  { name: 'Schnell', test: (r: Recipe) => totalMinutes(r) > 0 && totalMinutes(r) <= 30, empty: 'Hier stehen Rezepte, die höchstens 30 Minuten dauern.' },
]
const HEIGHTS = [150, 214, 190, 160]

export const FavoriteButton = ({ recipe, className }: { recipe: Recipe; className?: string }) => (
  <RoundButton
    label="Favorit" aria-pressed={recipe.favorite} className={className}
    onClick={() => void save(['recipes', { ...recipe, favorite: !recipe.favorite }])}
  >
    <Heart className="herz" fill={recipe.favorite ? 'currentColor' : 'none'} />
  </RoundButton>
)

// Filter und Suche bleiben erhalten, wenn man aus einem Rezept zurückkommt.
let lastFilter = 0
let lastSearch: string | undefined

export function Recipes() {
  const { recipes, foods } = useLibrary()
  const [filter, setFilter] = useState(lastFilter)
  const [search, setSearch] = useState(lastSearch)
  lastFilter = filter
  lastSearch = search

  const word = search?.trim().toLocaleLowerCase('de') ?? ''
  const shown = recipes.filter((r) => (word ? r.title.toLocaleLowerCase('de').includes(word) : FILTERS[filter].test(r)))
  // Oben steht groß das neueste Rezept mit Foto, am liebsten ein Favorit.
  const big = word ? undefined : shown.find((r) => r.imageId && r.favorite) ?? shown.find((r) => r.imageId)
  const small = shown.filter((r) => r !== big)
  const info = (recipe: Recipe) => {
    if (recipe.status === 'draft') return 'Noch zu ergänzen'
    const sums = recipePerServing(recipe, foods)
    return [totalMinutes(recipe) && duration(totalMinutes(recipe)), known(sums.kcal) && kcalText(sums)].filter(Boolean).join(', ')
  }

  return (
    <>
      <header className="kopf">
        <div className="zwischen mittig">
          <h1 className="titel-gross">Rezepte</h1>
          {recipes.length > 0 && <span className="zeile eng">
            <RoundButton label={search === undefined ? 'Suchen' : 'Suche schließen'} onClick={() => setSearch(search === undefined ? '' : undefined)}>
              {search === undefined ? <Search /> : <X />}
            </RoundButton>
            <Link to="rezept-import" className="rundknopf" aria-label="Neues Rezept"><Plus /></Link>
          </span>}
        </div>
        {search !== undefined && <label className="suche"><Search size={20} />
          <input type="search" aria-label="Rezept suchen" placeholder="Rezept suchen" autoFocus={!search} value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>}
        {search === undefined && <button className="knopf knopf--zweit" onClick={() => { startPaste(); go('rezept-import') }}><ClipboardPaste size={22} />Kopierten Link einfügen</button>}
        {recipes.length > 0 && !word && <div className="reiter" role="tablist">
          {FILTERS.map(({ name, test }, i) => (
            <button key={name} role="tab" aria-selected={i === filter} onClick={() => setFilter(i)}>
              {name}{i === 0 && ` ${recipes.filter(test).length}`}
            </button>
          ))}
        </div>}
      </header>
      {big && (
        <article className="rezept rezept--gross">
          <Link to={`rezept/${big.id}`}><Photo recipe={big} grows /></Link>
          <div className="zwischen">
            <Link to={`rezept/${big.id}`}><h2 className="abschnitt">{big.title}</h2><span className="leise">{info(big)}</span></Link>
            <FavoriteButton recipe={big} className="rundknopf--blank" />
          </div>
        </article>
      )}
      {small.length > 0 && (
        <div className="spalten">
          {[0, 1].map((column) => (
            <div key={column}>
              {small.map((recipe, i) => i % 2 === column && (
                <article className="rezept" key={recipe.id}><Link to={`rezept/${recipe.id}`}>
                  <Photo recipe={recipe} grows style={{ height: HEIGHTS[i % 4] }} />
                  <h2 className="karten-titel">{recipe.title}</h2><span className="leise">{info(recipe)}</span>
                </Link></article>
              ))}
            </div>
          ))}
        </div>
      )}
      {!recipes.length ? (
        <div className="inhalt leer">
          <h2 className="abschnitt">Noch keine Rezepte</h2>
          <span>Kopiere den Link einer Rezeptseite oder eines Instagram-Beitrags, oder schreib es selbst.</span>
          <Link to="rezept-import" className="knopf"><Plus />Rezept anlegen</Link>
        </div>
      ) : !shown.length && <p className="inhalt">{word ? 'Kein Rezept mit diesem Namen gefunden.' : FILTERS[filter].empty}</p>}
    </>
  )
}
