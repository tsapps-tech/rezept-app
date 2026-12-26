# Datenmodell und lokale Datenbank

Stand: 26.12.2026, Strukturversion 1. Umgesetzt in `src/data`. Lebensmittelsuche im Tagebuch und Einkaufsliste folgen, ihre Tabellen gibt es schon.

## Grundregeln

1. **Rezept und Mahlzeit sind getrennt.** Ein Tagebucheintrag enthält eine vollständige Kopie der Nährwerte (`snapshot`). Verweise auf Rezept oder Lebensmittel dienen nur zum Wiederfinden, gerechnet wird nie mit ihnen.
2. **Unbekannt ist nicht 0.** Fehlt ein Wert, fehlt der Schlüssel. Summen zählen fehlende Posten mit (`missing`). Die Anzeige lautet dann „mindestens“.
3. **Jeder Wert kennt Art und Herkunft.** Arten: `stated` (Packung oder Quelle), `reference` (Durchschnitt einer Nährwerttabelle), `estimated` (geschätzt). Eine Summe mit einem geschätzten Posten gilt als geschätzt.
4. **Tage sind Kalendertage** (`JJJJ-MM-TT`), keine Zeitpunkte. Reisen und Sommerzeit verschieben keine Einträge.
5. **Alle Kennungen sind UUIDs.** Zwei Geräte können dadurch später unabhängig Daten anlegen.
6. **Löschen setzt `deletedAt`.** Jede Abfrage blendet solche Einträge aus. Ohne diesen Vermerk könnte ein späterer Abgleich Gelöschtes zurückbringen.

## Tabellen

| Tabelle | Inhalt | Wichtig |
| --- | --- | --- |
| `foods` | Lebensmittel, die der Nutzer verwendet | Nährwerte je 100 g oder 100 ml, Portionsgrößen, Quelle, Barcode |
| `recipes` | Rezepte mit Zutaten und Schritten | `draft` für ungeprüfte Importe und reine Links |
| `categories` | Rezeptkategorien | |
| `images` | Fotos | `ArrayBuffer`, vor dem Speichern verkleinern; werden ersetzt, nie geändert |
| `diary` | Gegessenes | Tag, Mahlzeit, Menge, `snapshot` |
| `weights` | Gewicht | ein Wert pro Tag, eine neue Eingabe ersetzt ihn |
| `goals` | Tagesziele | gelten ab `validFrom`, frühere Tage behalten ihr Ziel |
| `plan` | Wochenplan | Rezept, Lebensmittel oder freier Text |
| `shopping` | Einkaufsliste | aus dem Plan berechnet oder von Hand eingetragen |
| `settings` | Einstellungen | |
| `device` | Zustand dieses Geräts, etwa letzte Sicherung | kommt nicht in die Sicherung |

Eine Mahlzeit ist keine eigene Tabelle, sondern alle Einträge mit gleichem Tag und gleicher Mahlzeit. Ein Eintrag aus dem Plan trägt `planEntryId`, daraus ergibt sich „schon gegessen“.

## Wichtige Entscheidungen

**Zutaten und Schritte stehen im Rezept, nicht in eigenen Tabellen.** Ein Rezept wird immer als Ganzes geladen, gespeichert und später geteilt. Nachteil: Ändern zwei Geräte gleichzeitig dasselbe Rezept, gewinnt beim Abgleich eine Fassung. Die Suche nach Rezepten mit einem Lebensmittel geht alle Rezepte durch, das ist bei einigen hundert unproblematisch.

**Nährwerte eines Rezepts** kommen aus den verknüpften Zutaten oder von der Quelle (`nutritionFrom`). Beide Angaben bleiben getrennt gespeichert. Zutaten ohne verknüpftes Lebensmittel oder ohne umrechenbare Menge gelten als fehlend. Der Nutzer kann Zutaten wie Pfeffer ausnehmen (`ignoreNutrition`).

**Umrechnen** zwischen g und ml nur mit bekannter Dichte, von „Stück“ oder „EL“ nur mit bekannter Portionsgröße. Geschätzte Mengen werden markiert.

**Mikronährstoffe** werden mitgespeichert, sobald eine Quelle sie liefert, auch wenn die App sie noch nicht zeigt. In alte Tagebuchkopien ließen sie sich nicht nachtragen.

**Energie** wird aus der Quelle übernommen und nicht aus den Makronährstoffen nachgerechnet. Steht nur kJ da, gilt kcal = kJ / 4,184.

**Einkaufsliste:** Addiert wird nur bei gleicher Zutat und gleicher Einheit. Haken bleiben beim Neuberechnen erhalten. Wird später mehr gebraucht als abgehakt, ist die Zeile wieder offen und zeigt den Rest.

## Lebensmittelquellen

| Quelle | Lizenz | Umgang |
| --- | --- | --- |
| [Bundeslebensmittelschlüssel 4.0](https://blsdb.de/download) | CC BY 4.0, kostenlos | 7.140 Lebensmittel. Eigene Datei, getrennt von den Nutzerdaten und austauschbar. |
| [Open Food Facts](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/tutorials/license-be-on-the-legal-side/) | ODbL, Fotos CC BY-SA | Einzelne Produkte bei Bedarf laden und nur auf dem Gerät speichern. |
| Eigene Angaben | | |

- Erst wenn ein Lebensmittel verwendet wird, wandert eine Kopie nach `foods`. Weitere Datenbanken sind eine neue `source.kind`, kein Umbau.
- Nennung in der App: „Max Rubner-Institut (2025), Bundeslebensmittelschlüssel (BLS), Version 4.0, Karlsruhe, DOI 10.25826/Data20251217-134202-0, CC BY 4.0“ mit Hinweis auf Umwandlung, dazu Open Food Facts mit Link.
- [BLS-Dokumentation](https://blsdb.de/assets/uploads/BLS_4_0_Dokumentation_DE.pdf): „-“ heißt keine Angabe und wird nie zu 0. „TR“ (Spuren), „<LOQ“ und „<LOD“ sind keine genauen Werte und werden als geschätzt übernommen. Werte gelten je 100 g essbarem Anteil. Die Herkunft „Logische Annahme“ gilt als geschätzt.
- Open Food Facts kennzeichnet in [Schema 3.5](https://openfoodfacts.github.io/documentation/docs/Product-Opener/schemas/schemas/product_nutrition_v3.5/) Schätzungen über `source`, `modifier` und den Zustand (`as_sold` oder `prepared`). Beim Einbau prüfen, welche Fassung die Schnittstelle liefert.
- BLS- und Open-Food-Facts-Daten nicht zu einer veröffentlichten Datenbank mischen. Vor einer Funktion, die Open-Food-Facts-Daten weitergibt, die Weitergabepflicht der ODbL prüfen.

## Sicherung

Eine ZIP-Datei mit `daten.json` (alle Tabellen außer `device`, mit Strukturversion und Anzahl je Tabelle) und den Fotos als Einzeldateien. Zusätzlicher Baustein: [fflate](https://github.com/101arrowz/fflate), MIT.

- Einspielen prüft zuerst die ganze Datei und ersetzt dann alles in einem Schritt. Bei einem Fehler bleibt der alte Stand.
- Sicherungen einer älteren Struktur werden umgewandelt, Sicherungen einer neueren abgelehnt.
- Die Datei ist nicht verschlüsselt. Darauf muss die App hinweisen.
- Eine Web-App kann auf dem iPhone nicht von selbst in „Dateien“ speichern. Sie erinnert daran, wenn die älteste ungesicherte Änderung sieben Tage alt ist.
- Beim ersten Start `navigator.storage.persist()` aufrufen. Das [senkt das Risiko](https://webkit.org/blog/14403/updates-to-storage-policy/), dass Safari Daten bei Platzmangel löscht, ersetzt aber keine Sicherung.

## Struktur später ändern

1. Jede Änderung bekommt eine neue Versionsnummer und eine Umwandlungsfunktion je Datensatz. Sie gilt für die Datenbank und für alte Sicherungen.
2. Veröffentlichte Umwandlungen werden nie mehr geändert.
3. Vor dem Umbau legt die App eine Kopie der Daten ohne Fotos an. Umwandlungen fassen Fotos nicht an.
4. Schlägt ein Umbau fehl, bleibt der alte Stand erhalten.

Bei neuen, freiwilligen Feldern ist kein Umbau nötig.

## Spätere Erweiterungen

- **Cloud-Abgleich:** vorbereitet durch UUIDs, `updatedAt` und `deletedAt`. Es fehlen Anmeldung, Server und Regeln für Konflikte.
- **Teilen:** Ein Rezept ist ein vollständiges Objekt. Für gemeinsame Nutzung kommt ein Besitzerfeld dazu.
- **KI und Fotoerkennung:** liefern Entwürfe (`draft`) oder geschätzte Werte (`estimated`), die der Nutzer prüft.
- **Apple Health:** liest und schreibt Gewicht und Tagebuch, braucht aber eine iPhone-Hülle.

## Geprüft

Ein Prototyp mit Dexie 4.4.7 lief am 26.12.2026 in Chromium durch 22 Prüfungen: Nährwertsummen, unveränderte Tagebucheinträge, Einkaufsliste, Sicherung und Einspielen, beschädigte Dateien, geglückter und fehlgeschlagener Umbau.

Auch mit fünf Jahren Tagebuch (21.912 Einträge) und 300 Fotos bleibt es schnell: ein Tag lädt in 2 ms, ein Jahr in 0,3 s, eine Sicherung mit 91 MB entsteht in etwa 3 s. Gemessen auf einem Rechner, nicht auf dem iPhone.

Offen: Sicherung und Umbau auf dem iPhone, besonders Tempo und Speicherbedarf bei vielen Fotos.
