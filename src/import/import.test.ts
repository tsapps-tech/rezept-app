import 'fake-indexeddb/auto'
import { expect, test, vi } from 'vitest'
import { appendText, cleanScan, importPage, embedAddress, importText, onlyLink } from '.'
import { canLoad, loadRecipe } from './load'
import { decodePage } from './page'

const names = (result: ReturnType<typeof importText>) => result.recipe.ingredients.map((i) => i.name)
const steps = (result: ReturnType<typeof importText>) => result.recipe.steps.map((s) => s.text)

test('Instagram-Text mit Überschriften, Emojis und Hashtags', () => {
  const result = importText(`🍝 CREMIGE TOMATENPASTA 🍝
Mein liebstes Feierabendgericht, fertig in 20 Minuten!

Zutaten für 2 Portionen:
▪️ 200g Fusilli
▪️ 1 Dose Tomaten
▪️ ½ TL Salz
▪️ etwas Chili

Für das Topping:
- 30 g Parmesan

Zubereitung:
1️⃣ Nudeln kochen.
2️⃣ Tomaten einkochen und mit Chili abschmecken.
3️⃣ Alles mischen.

Speichern nicht vergessen! ❤️
#pasta #feierabendküche #schnellerezepte`)
  expect(result.recipe).toMatchObject({ title: 'CREMIGE TOMATENPASTA', servings: 2, status: 'draft' })
  expect(names(result)).toEqual(['Fusilli', 'Tomaten', 'Salz', 'Chili', 'Parmesan'])
  expect(result.recipe.ingredients[0]).toMatchObject({ amount: 200, unit: 'g' })
  expect(result.recipe.ingredients[4].group).toContain('Topping')
  expect(steps(result).slice(0, 2)).toEqual(['Nudeln kochen.', 'Tomaten einkochen und mit Chili abschmecken.'])
  expect(result.missing).toEqual([])
})

test('Text ohne Überschriften', () => {
  const result = importText(`Cremige Linsensuppe
200 g rote Linsen
400 ml Kokosmilch
2 Möhren
1 Dose Tomaten
etwas Chili
Möhren würfeln und anbraten. Linsen, Tomaten und Kokosmilch dazugeben. Ca. 20 Minuten köcheln, mit Chili abschmecken und heiß servieren.`)
  expect(result.recipe.title).toBe('Cremige Linsensuppe')
  expect(names(result)).toEqual(['rote Linsen', 'Kokosmilch', 'Möhren', 'Tomaten', 'Chili'])
  expect(steps(result)).toHaveLength(3)
  expect(result.missing).toEqual(['servings'])
})

test('Bildschirmfoto: Bedienelemente fallen weg, umbrochene Zeilen gehören zusammen', () => {
  const result = importText(`14:32
Beiträge
Folgen
Gefällt 1.234 Mal
kochen_mit_lea Ofengemüse mit Feta
Zutaten (4 Personen)
500 g Kartoffeln
200 g Feta
Zubereitung
1. Kartoffeln waschen und in kleine Spalten
schneiden.
2. Mit Feta 35 Minuten bei 200 Grad backen.
Alle 56 Kommentare ansehen
vor 3 Tagen`, 'image')
  expect(result.recipe.source.kind).toBe('image')
  expect(result.recipe.servings).toBe(4)
  expect(names(result)).toEqual(['Kartoffeln', 'Feta'])
  expect(steps(result)).toEqual(['Kartoffeln waschen und in kleine Spalten schneiden.', 'Mit Feta 35 Minuten bei 200 Grad backen.'])
})

test('Nährwerte nur übernehmen, wenn sie pro Portion gelten', () => {
  const recipe = (line: string) => importText(`Bowl\nZutaten für 2 Personen\n200 g Reis\nZubereitung\nReis kochen.\n${line}`).recipe
  expect(recipe('Nährwerte pro Portion: 450 kcal, 35 g Eiweiß, 40 g Kohlenhydrate, 12 g Fett')).toMatchObject({
    nutritionFrom: 'source',
    statedPerServing: { kcal: { amount: 450 }, protein: { amount: 35 }, carbs: { amount: 40 }, fat: { amount: 12 } },
  })
  expect(recipe('Pro Portion: 450 kcal | Eiweiß: 35 g | Fett: 12 g').statedPerServing).toMatchObject({ protein: { amount: 35 }, fat: { amount: 12 } })
  const unclear = recipe('900 kcal, 70 g Protein')
  expect(unclear.statedPerServing).toBeUndefined()
  expect(unclear.nutritionFrom).toBe('ingredients')
  expect(unclear.note).toContain('900 kcal')
})

test('Englischer Beitrag und Zeiten', () => {
  const result = importText('Banana Bread\nServes 8\nPrep time: 15 min\nCook time: 1 hour\nIngredients:\n3 bananas\n2 cups flour\nInstructions:\nMash the bananas.\nBake at 180 C.')
  expect(result.recipe).toMatchObject({ title: 'Banana Bread', servings: 8, prepMinutes: 15, cookMinutes: 60 })
  expect(names(result)).toEqual(['bananas', 'flour'])
  expect(steps(result)).toHaveLength(2)
})

test('Zeitangabe hinter „Zubereitung“ ist kein Schritt', () => {
  const result = importText('Salat\nZubereitung: 20 Min.\nZutaten:\n1 Gurke\nSo geht’s:\nGurke schneiden.')
  expect(result.recipe.cookMinutes).toBe(20)
  expect(steps(result)).toEqual(['Gurke schneiden.'])
})

test('Text ohne Rezept behauptet nichts', () => {
  const result = importText('Was für ein schöner Tag am See!')
  expect(result.recipe.ingredients).toEqual([])
  expect(result.missing).toEqual(['servings', 'ingredients', 'steps'])
})

test('Mehrere Bildschirmfotos: Überschneidung nur einmal', () => {
  const both = appendText('Suppe\nZutaten\n200 g Linsen\n2 große Möhren\n1 Dose Tom', 'Zutaten\n200 g Linsen\n2 große Möhren\n1 Dose Tomaten\n1 Zwiebel')
  expect(both).toBe('Suppe\nZutaten\n200 g Linsen\n2 große Möhren\n1 Dose Tomaten\n1 Zwiebel')
  expect(appendText('Suppe', 'Zutaten')).toBe('Suppe\nZutaten')
})

test('Lesefehler der Texterkennung', () => {
  const result = importText(cleanScan('kochen_mit_lea Linsensuppe &\nZutaten\n* 400 mi Kokosmilch\n°% TL Kreuzkümmel\ne etwas Chili'), 'image')
  expect(result.recipe.title).toBe('Linsensuppe')
  expect(names(result)).toEqual(['Kokosmilch', '? TL Kreuzkümmel', 'Chili'])
  expect(result.recipe.ingredients.map((i) => [i.amount, i.unit])).toEqual([[400, 'ml'], [undefined, undefined], [undefined, undefined]])
})

test('Links', () => {
  expect(onlyLink(' https://www.instagram.com/reel/abc/?igsh=xyz== ')).toBe('https://www.instagram.com/reel/abc/')
  expect(onlyLink('Schau mal https://example.com')).toBeUndefined()
  expect(importText('https://www.instagram.com/p/abc/?utm_source=ig\nSuppe\n200 g Linsen').recipe.source)
    .toMatchObject({ kind: 'instagram', url: 'https://www.instagram.com/p/abc/' })
})

const page = (data: unknown, text = '') => importPage('https://beispiel.de/suppe',
  `<head><title>Suppe | Beispiel</title><script type="application/ld+json">${typeof data === 'string' ? data : JSON.stringify(data)}</script></head><main>${text}</main>`)

test('Webseite mit Rezeptdaten', () => {
  const result = page({
    '@graph': [{ '@type': 'WebPage' }, {
      '@type': ['Recipe'], name: 'M&ouml;hren &amp; Linsen', recipeYield: ['4', '4 Portionen'], prepTime: 'PT15M', totalTime: 'PT1H',
      recipeIngredient: ['200 g rote Linsen', '1/2 TL Salz'], author: { name: 'Lea' },
      recipeInstructions: [{ '@type': 'HowToSection', itemListElement: [{ '@type': 'HowToStep', text: '<p>Kochen.</p>' }, { text: 'Essen.' }] }],
      nutrition: { calories: '420 kcal', proteinContent: '18,5 g' },
    }],
  })
  expect(result.recipe).toMatchObject({
    title: 'Möhren & Linsen', servings: 4, prepMinutes: 15, cookMinutes: 45,
    source: { kind: 'website', url: 'https://beispiel.de/suppe', author: 'Lea' },
    statedPerServing: { kcal: { amount: 420 }, protein: { amount: 18.5 } },
  })
  expect(steps(result)).toEqual(['Kochen.', 'Essen.'])
  expect(result.missing).toEqual([])
})

test('Webseite: fehlerhafte Daten, Nährwerte pro 100 g, Schritte als ein Text', () => {
  const broken = page('{"@type":"Recipe","name":"Brot","recipeYield":"500 g","recipeIngredient":["1 kg Mehl"],"recipeInstructions":"Kneten.\nBacken.","nutrition":{"calories":"250 kcal","servingSize":"100 g"}}')
  expect(broken.recipe.title).toBe('Brot')
  expect(broken.missing).toEqual(['servings'])
  expect(broken.recipe.statedPerServing).toBeUndefined()
})

test('Webseite: Foto und Titel aus den Kopfdaten', () => {
  const result = importPage('https://beispiel.de/a/suppe', `<head><meta content="/bilder/a.jpg?x=1&amp;y=2" property="og:image">
    <script type="application/ld+json">{"@type":"Recipe","name":"Möhrensuppe","recipeYield":4,"recipeIngredient":["500 g Möhren"],"recipeInstructions":"Kochen."}</script></head>`)
  expect(result.recipe).toMatchObject({ title: 'Möhrensuppe', servings: 4 })
  expect(result.image).toBe('https://beispiel.de/bilder/a.jpg?x=1&y=2')
})

test('Webseite ohne Rezeptdaten und ohne Rezept', () => {
  const result = importPage('https://beispiel.de/x', '<head><title>Omas Suppe</title></head><nav>1 Menü</nav><main><h2>Zutaten</h2><ul><li>200 g Linsen</li><li>2 M&ouml;hren</li></ul><h2>Zubereitung</h2><p>Alles kochen.</p></main>')
  expect(result.recipe.title).toBe('Omas Suppe')
  expect(names(result)).toEqual(['Linsen', 'Möhren'])
  expect(steps(result)).toEqual(['Alles kochen.'])
  expect(importPage('https://beispiel.de/x', '<title>Bitte warten</title>').missing).toContain('ingredients')
})

test('Alte Zeichensätze', () => {
  const bytes = Uint8Array.from('<meta charset="iso-8859-1"><p>M\u00f6hre</p>', (char) => char.charCodeAt(0))
  expect(decodePage(bytes)).toContain('Möhre')
  expect(decodePage(new TextEncoder().encode('Möhre'), 'text/html; charset=UTF-8')).toBe('Möhre')
})

test('Netzwerke, die Auslesen verbieten, werden nie abgerufen', async () => {
  const fetched = vi.spyOn(globalThis, 'fetch')
  for (const url of ['https://www.instagram.com/p/a/', 'https://instagram.com/reel/a/', 'https://m.facebook.com/x', 'https://vm.tiktok.com/x', 'https://de.pinterest.com/pin/1/']) {
    expect(canLoad(url)).toBe(false)
    await expect(loadRecipe(url)).rejects.toThrow()
  }
  expect(fetched).not.toHaveBeenCalled()
  expect(canLoad('https://www.chefkoch.de/rezepte/1/')).toBe(true)
  fetched.mockRestore()
})

test('Einbettung nur für Instagram-Beiträge', () => {
  expect(embedAddress('https://www.instagram.com/lea/reel/aB-c_1/')).toBe('https://www.instagram.com/reel/aB-c_1/embed/captioned/')
  expect(embedAddress('https://www.instagram.com/lea/')).toBeUndefined()
  expect(embedAddress('https://boese.de/instagram.com/p/abc/')).toBeUndefined()
})
