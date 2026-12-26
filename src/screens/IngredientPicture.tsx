import { pictureFor } from '../data/catalog'

/** Kleines Bild einer Zutat. Gibt es keins, steht dort der Anfangsbuchstabe statt eines unpassenden Bilds. */
export function IngredientPicture({ name }: { name: string }) {
  const picture = pictureFor(name)
  return (
    <span className="zutat-bild" aria-hidden="true">
      {picture ? <img src={`./zutaten/${picture}.webp`} alt="" width={36} height={36} /> : name.trim().charAt(0).toUpperCase()}
    </span>
  )
}
