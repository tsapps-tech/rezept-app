/**
 * Gängige Einkäufe mit Abteilung und Angebotsseite bei kaufDA (https://www.kaufda.de/Angebote/<Seite>).
 * Nur Seiten, die am 26.12.2026 auf kaufDA verlinkt waren: Bei erfundenen Namen zeigt kaufDA eine Fehlerseite.
 * Die App verlinkt nur. Angebote auszulesen oder zu speichern erlauben die Nutzungsbedingungen nicht.
 *
 * Schreibweise: Seite: Name/Mehrzahl | weiterer Name/Mehrzahl. Ohne Namen gilt der Name der Seite.
 * „-“ statt einer Seite: nur für die Abteilung, eine Angebotsseite ist nicht bekannt.
 */
const PRODUCE = `
Kartoffeln: Kartoffel/Kartoffeln|Pellkartoffel/Pellkartoffeln
Suesskartoffeln: Süßkartoffel/Süßkartoffeln
Zwiebeln: Zwiebel/Zwiebeln|Speisezwiebel/Speisezwiebeln
rote-Zwiebeln: rote Zwiebel/rote Zwiebeln
Gemuesezwiebeln: Gemüsezwiebel/Gemüsezwiebeln
Fruehlingszwiebeln: Frühlingszwiebel/Frühlingszwiebeln
Lauchzwiebeln: Lauchzwiebel/Lauchzwiebeln
Schalotten: Schalotte/Schalotten
Knoblauch: Knoblauch|Knoblauchzehe/Knoblauchzehen
Lauch: Lauch|Lauchstange/Lauchstangen
Porree
Moehren: Möhre/Möhren|Mohrrübe/Mohrrüben
Karotten: Karotte/Karotten
Tomaten: Tomate/Tomaten|Kirschtomate/Kirschtomaten|Cherrytomate/Cherrytomaten|Cocktailtomate/Cocktailtomaten|Rispentomate/Rispentomaten
Gurken: Gurke/Gurken|Salatgurke/Salatgurken|Schlangengurke/Schlangengurken
Paprika: Paprika/Paprikas|Paprikaschote/Paprikaschoten|Spitzpaprika
Zucchini: Zucchini/Zucchinis
Auberginen: Aubergine/Auberginen
Broccoli: Brokkoli|Broccoli
Blumenkohl
Gruenkohl: Grünkohl
Kuerbis: Kürbis/Kürbisse|Hokkaido|Hokkaidokürbis|Butternusskürbis
Spargel
Gruener-Spargel: grüner Spargel
Spinat
Blattspinat
Mangold
Salat: Salat|Blattsalat|Kopfsalat|Feldsalat
Eisbergsalat
Bohnen: grüne Bohnen|Bohne/Bohnen
Zuckerschoten: Zuckerschote/Zuckerschoten
Rote-Bete: Rote Bete|Rote Beete
Rettich
Rhabarber
Artischocken: Artischocke/Artischocken
Sojasprossen
Ingwer
Champignons: Champignon/Champignons
Pfifferlinge: Pfifferling/Pfifferlinge
Kraeuterseitling: Kräuterseitling/Kräuterseitlinge
Steinpilze: Steinpilz/Steinpilze
Shiitake: Shiitake|Shiitakepilze
Pilze: Pilz/Pilze
Chili: Chilischote/Chilischoten
Aepfel: Apfel/Äpfel
Bananen: Banane/Bananen
Orangen: Orange/Orangen
Mandarinen: Mandarine/Mandarinen
Zitronen: Zitrone/Zitronen|Zitronensaft|Zitronenschale|Zitronenabrieb|Bio-Zitrone/Bio-Zitronen
Limetten: Limette/Limetten|Limettensaft
Erdbeeren: Erdbeere/Erdbeeren
Himbeeren: Himbeere/Himbeeren
Heidelbeeren: Heidelbeere/Heidelbeeren|Blaubeere/Blaubeeren
Johannisbeeren: Johannisbeere/Johannisbeeren
Kirschen: Kirsche/Kirschen
Weintrauben: Weintraube/Weintrauben|Trauben
Pflaumen: Pflaume/Pflaumen
Zwetschgen: Zwetschge/Zwetschgen
Mango: Mango/Mangos
Avocado: Avocado/Avocados
Granatapfel: Granatapfel/Granatäpfel|Granatapfelkerne
Wassermelone: Wassermelone/Wassermelonen
-: Birne/Birnen|Kiwi/Kiwis|Ananas|Pfirsich/Pfirsiche|Nektarine/Nektarinen|Aprikose/Aprikosen|Brombeere/Brombeeren|Melone/Melonen
-: Staudensellerie|Knollensellerie|Sellerie|Fenchel|Kohlrabi|Weißkohl|Rotkohl|Rosenkohl|Wirsing|Chinakohl|Spitzkohl|Pak Choi|Pastinake/Pastinaken|Radieschen|Rucola|Römersalat|Romanasalat|Maiskolben
-: Petersilie|Basilikum|Schnittlauch|Koriander|Dill|Minze|Rosmarin|Thymian|Kresse|Zitronengras
Obst
Gemuese: Gemüse|Suppengemüse|Suppengrün
`
const CHILLED = `
Milch: Milch|Vollmilch|H-Milch
Butter
Margarine
Sahne: Sahne|Schlagsahne
Kochsahne
Quark: Quark|Magerquark|Speisequark
Skyr
Joghurt: Joghurt|Naturjoghurt|Jogurt
Kaese: Käse
Reibekaese: Reibekäse|geriebener Käse|Streukäse
Parmesan
Mozzarella
Bueffel-Mozzarella: Büffelmozzarella
Feta: Feta|Fetakäse
Schafskaese: Schafskäse
Ziegenkaese: Ziegenkäse
Frischkaese: Frischkäse
Huettenkaese: Hüttenkäse|körniger Frischkäse
Ricotta
Mascarpone
Halloumi
Gorgonzola
Manchego
Eier: Ei/Eier|Hühnerei/Hühnereier|Eigelb|Eiweiß
Tofu
Sojajoghurt
Hummus
Gnocchi
Maultaschen
Tortellini
Ravioli
Hackfleisch: Hackfleisch|Rinderhack|Rinderhackfleisch|Hack
Veganes-Hackfleisch: veganes Hackfleisch|veganes Hack
Haehnchen: Hähnchen|Hähnchenfleisch|Hähnchenschenkel
Haehnchenbrust: Hähnchenbrust|Hühnerbrust
Haehnchenbrustfilet: Hähnchenbrustfilet/Hähnchenbrustfilets|Hähnchenfilet
Pute: Pute|Putenfleisch|Putenschnitzel
Putenbrust: Putenbrust|Putenbrustfilet
Gulasch: Gulasch|Rindergulasch|Schweinegulasch
Rinderfilet
Rinderroulade: Rinderroulade/Rinderrouladen
Roastbeef
Schweinefilet
Schweinenacken
Lamm: Lamm|Lammfleisch
Ente
Gans
Fleisch: Fleisch|Rindfleisch|Schweinefleisch
Bacon: Bacon|Frühstücksspeck
Schinken
Kochschinken: Kochschinken|gekochter Schinken
Serrano: Serrano|Serranoschinken
Parmaschinken
Salami
Chorizo
Salsiccia
Wurst
Lachs
Lachsfilet: Lachsfilet/Lachsfilets
Garnelen: Garnele/Garnelen
Kabeljau
Forelle: Forelle/Forellen
Muscheln: Muschel/Muscheln
Miesmuscheln: Miesmuschel/Miesmuscheln
-: Buttermilch|Schmand|Crème fraîche|Saure Sahne|Kefir|Hefe|Speck|Räucherlachs|Räuchertofu|Tempeh
Fisch
`
const STAPLES = `
Nudeln: Nudeln|Penne|Fusilli|Tagliatelle|Linguine|Farfalle|Rigatoni
Spaghetti
Makkaroni
Pasta
Lasagneplatten: Lasagneplatte/Lasagneplatten
Reisnudeln
Glasnudeln
Mie-Nudeln: Mie-Nudeln|Mienudeln
Reis: Reis|Langkornreis
Basmati-Reis: Basmatireis|Basmati-Reis
Jasmin-Reis: Jasminreis|Jasmin-Reis
Risotto-Reis: Risottoreis|Risotto-Reis|Arborio
Sushi-Reis: Sushireis|Sushi-Reis
Rundkornreis: Rundkornreis|Milchreis
Reispapier
Mehl
Weizenmehl
Dinkelmehl
Vollkornmehl
Paniermehl: Paniermehl|Semmelbrösel
Griess: Grieß|Weichweizengrieß|Hartweizengrieß
Zucker
Gelierzucker
Natron
Gelatine
Ahornsirup
Honig
Marmelade: Marmelade|Konfitüre
Nutella
Erdnussbutter
Erdnussmus
Mandelmus
Schokolade: Schokolade|Zartbitterschokolade
Kokosflocken: Kokosflocken|Kokosraspel
Haferflocken
Linsen: Linsen|rote Linsen
Kichererbsen
Kichererbsenmehl
Kidneybohnen
Erbsen
Dosentomaten: Dosentomaten|gehackte Tomaten|stückige Tomaten|geschälte Tomaten
Kokosmilch
Mandelmilch
Sojamilch
Thunfisch
Mandeln: Mandel/Mandeln
Walnuesse: Walnuss/Walnüsse
Haselnuesse: Haselnuss/Haselnüsse
Cashewkerne: Cashewkerne|Cashews
Erdnuesse: Erdnuss/Erdnüsse
Pistazien
Pinienkerne
Sonnenblumenkerne
Kuerbiskerne: Kürbiskerne
Olivenoel: Olivenöl
Sonnenblumenoel: Sonnenblumenöl
Rapsoel: Rapsöl
Sesamoel: Sesamöl
Kokosoel: Kokosöl
Leinoel: Leinöl
Oel: Öl|Pflanzenöl|Speiseöl
Butterschmalz
Essig
Balsamico: Balsamico|Balsamicoessig
Apfelessig
Reisessig
Weissweinessig: Weißweinessig
Rotweinessig
Senf
Dijonsenf: Dijonsenf|Dijon-Senf
Ketchup: Ketchup|Tomatenketchup
Mayonnaise
Ajvar
Currypaste
Sambal-Oelek: Sambal Oelek
Salz: Salz|Meersalz
Kurkuma
Kuemmel: Kümmel
Brot
Vollkornbrot
Toastbrot: Toastbrot|Toast
Baguette: Baguette/Baguettes
Broetchen: Brötchen
Fladenbrot
Tortilla: Tortilla/Tortillas|Tortillafladen|Wraps
Kekse
Chips
Wasser: Mineralwasser|Sprudelwasser
Kaffee
Kaffeebohnen
Cola
Bier
Gluehwein: Glühwein
-: Pfeffer|Paprikapulver|Currypulver|Curry|Zimt|Muskat|Muskatnuss|Oregano|Kreuzkümmel|Cumin|Garam Masala|Ras el-Hanout|Lorbeerblatt/Lorbeerblätter|Chiliflocken|Chilipulver
-: Backpulver|Trockenhefe|Vanillezucker|Vanilleextrakt|Puderzucker|brauner Zucker|Speisestärke|Kakao|Kakaopulver
-: Gemüsebrühe|Hühnerbrühe|Rinderbrühe|Tomatenmark|passierte Tomaten|getrocknete Tomaten|Sojasauce|Sojasoße|Fischsauce|Tahini|Pesto|Kapern|Oliven|Mais
-: Couscous|Bulgur|Quinoa|Sesam|Leinsamen|Chiasamen|Rosinen|Kokosraspeln|weiße Bohnen|schwarze Bohnen|Rotwein|Weißwein
`

export const AISLES = ['Gemüse und Obst', 'Kühlregal, Fleisch und Fisch', 'Vorrat und Getränke', 'Weiteres'] as const
export type Aisle = (typeof AISLES)[number]
interface Grocery { name: string; page?: string; aisle: Aisle }

const key = (text: string) => text.toLocaleLowerCase('de').replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\d-]+/gu, ' ').trim()

const groceries = new Map<string, Grocery>()
;[PRODUCE, CHILLED, STAPLES].forEach((list, index) => {
  for (const line of list.trim().split('\n')) {
    const [page, names = page] = line.split(': ')
    for (const pair of names.split('|')) {
      const forms = pair.split('/')
      for (const form of forms) groceries.set(key(form), { name: forms.at(-1)!, page: page === '-' ? undefined : page, aisle: AISLES[index] })
    }
  }
})

/** Aufgezählt wird fürs Prüfen in den Tests. */
export const allPages = () => [...new Set([...groceries.values()].map((grocery) => grocery.page))].filter((page) => page !== undefined)

/** Findet auch „frischer Blattspinat“ oder „Butter zum Braten“, aber nicht „Butterkeks“. */
function find(name: string): Grocery | undefined {
  const words = key(name).split(' ')
  const pairs = words.slice(1).map((word, i) => `${words[i]} ${word}`)
  return groceries.get(words.join(' ')) ?? [...pairs, ...words].map((part) => groceries.get(part)).find(Boolean)
}

export const aisleOf = (name: string): Aisle => find(name)?.aisle ?? 'Weiteres'
export const offersUrl = (name: string): string | undefined => {
  const page = find(name)?.page
  return page && `https://www.kaufda.de/Angebote/${page}`
}
/** Einzahl und Mehrzahl gelten als dieselbe Zutat, „Zwiebel“ und „rote Zwiebel“ nicht. */
export const mergeName = (name: string): string => groceries.get(key(name))?.name ?? name.trim()
