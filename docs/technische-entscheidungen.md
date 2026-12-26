# Technische Entscheidungen

## 1. Web-App statt Expo (26.12.2026)

Die App ist eine Web-App für den iPhone-Home-Bildschirm und läuft über GitHub Pages. Tim hat diesen Weg gewählt.

- **Grund:** Sie lässt sich ohne Mac, App Store und Apple-Gebühr dauerhaft und offline nutzen. Expo Go ist nur ein Testwerkzeug.
- **Folgen:** Der Code ist öffentlich, alle Eingaben bleiben auf dem Gerät. Ohne Sicherungsdatei gehen Daten beim Löschen der App verloren. Apple Health ist nur über eine spätere iPhone-Hülle (Capacitor) erreichbar.
- **Adresse:** Der Gerätespeicher hängt an der Internetadresse. Sie darf nicht ohne vorherige Datensicherung geändert werden.
- **Bausteine:** React, Vite, Dexie, zxing-wasm, Tesseract.js. Die Lizenzen sind MIT oder Apache 2.0.

## 2. Test auf dem iPhone (26.12.2026)

Getestet mit Safari 27.3, gestartet vom Home-Bildschirm.

| Prüfung | Ergebnis |
| --- | --- |
| Start vom Home-Bildschirm | Klappt |
| Daten nach Neustart vorhanden | Klappt |
| Barcode und Produktsuche bei Open Food Facts | Klappt |
| Texterkennung | Läuft in etwa 1 Sekunde, Genauigkeit noch nicht bewertet |
| Start ohne Internet | Klappt |

Noch offen: Haltbarkeit der Daten über Wochen und Import mit echten Links (Abschnitt 6).

## 3. Datenmodell und Sicherung (26.12.2026)

Der vollständige Plan steht in [datenmodell.md](datenmodell.md).

- **Tagebuch:** Jeder Eintrag enthält eine Kopie der damaligen Nährwerte. Spätere Änderungen an Rezepten oder Lebensmitteln wirken nicht zurück.
- **Nährwerte:** Unbekannte Werte zählen nie als 0. Geschätztes bleibt bis in die Tagessumme gekennzeichnet.
- **Lebensmittel:** Grundlage sind Bundeslebensmittelschlüssel 4.0 (CC BY 4.0) und Open Food Facts (ODbL), beide kostenlos mit Namensnennung.
- **Sicherung:** Eine ZIP-Datei mit Daten und Fotos gehört in die erste Version.

## 4. Grundgerüst (26.12.2026)

- **Umfang:** Heute, Rezepte, Tagebuch, Plan, Verlauf, Ziele und Sicherung arbeiten mit echten Eingaben. Beispieldaten gibt es nicht. Zutaten, Kochmodus, Import, Barcode, Lebensmittelsuche und Einkaufsliste kommen später (Einkaufsliste: siehe 7).
- **Navigation:** Eigener kleiner Router über den Adressteil nach `#`, weil GitHub Pages nur eine Seite ausliefert. Beim Öffnen eines Rezepts wächst das Foto aus der Karte (View Transitions).
- **Rezepte im Speicher:** Alle Rezepte werden beim Start geladen, Fotos erst bei Bedarf. Das ist bei einigen hundert Rezepten unproblematisch.
- **Darstellung (Hell/Dunkel):** Liegt in `localStorage` statt in der Datenbank, damit die Farben vor dem ersten Bild stimmen. Sie ist deshalb nicht in der Sicherung.
- **Sicherung in zwei Schritten:** Erst Datei erstellen, dann speichern. Das iPhone erlaubt den Teilen-Dialog nur direkt nach einem Tippen.
- **Barcode:** `src/scanner.ts` ist auf dem iPhone geprüft, aber noch nicht eingebunden.
- **Neue Bausteine:** fflate (MIT), lucide-react (ISC). Nur zum Testen: vitest (MIT), fake-indexeddb (Apache 2.0).
- **Voraussetzung:** Safari ab 17.5, Chrome und Edge ab 123, Firefox ab 125 wegen `light-dark()` und Popover.

## 5. Zutaten und berechnete Nährwerte (26.12.2026)

- **Struktur:** Unverändert Version 1. `Ingredient` und `Step` gab es schon, bestehende Rezepte brauchen keinen Umbau und behalten ihre eingetragenen Werte.
- **Zeilenleser:** `src/data/ingredients.ts` zerlegt „2 EL Olivenöl“ in Menge, Einheit und Name. Auch der Import nutzt ihn.
- **Häufige Zutaten:** `src/data/catalog.ts` enthält Schreibweisen, Bild, übliche Gewichte und BLS-Schlüssel. Nur eindeutige Namen bekommen automatisch Nährwerte. „Gekochte“ oder „getrocknete“ Zutaten bleiben offen, wenn es keinen eigenen Eintrag gibt.
- **Gewichte:** „1 Zwiebel“ oder „2 EL“ rechnet die App mit üblichen Küchenwerten um. Das sind eigene Schätzungen, das Ergebnis trägt „ca.“. Der Nutzer kann jedes Gewicht überschreiben. Ist kein Gewicht bekannt, fehlt die Zutat in der Summe („mind.“).
- **Salz und Wasser ohne Menge** zählen mit 0 kcal, weil das bei jeder Menge stimmt. Der Salzwert selbst gilt dann als fehlend.
- **Annahmen:** Hülsenfrüchte ohne den Zusatz „getrocknet“ gelten als Dosenware, außer Linsen. „Milch“ ist Vollmilch, „Käse“ ist Gouda. Welches Lebensmittel zählt, steht beim Antippen der Zutat.
- **Nährwertdatei:** `scripts/build-bls.py` baut `public/bls.json` aus dem BLS 4.0 (1,1 MB, komprimiert 0,4 MB). Sie wird erst im Editor geladen und liegt für offline im App-Speicher. Gemischtes Hackfleisch fehlt im BLS und ist der als geschätzt markierte Mittelwert aus Rind und Schwein. Die meisten getrockneten Gewürze fehlen im BLS ganz.
- **Bilder:** Fluent Emoji von Microsoft (MIT), verkleinert, zusammen 0,2 MB. Ohne passendes Bild steht der Anfangsbuchstabe da.

## 6. Rezeptimport (26.12.2026)

- **Ein Weg für alles:** Link kopieren, in der App einfügen. Tim möchte weder Kurzbefehle noch Bildschirmfotos als Hauptweg. Bilder lassen sich weiterhin lesen.
- **Webseiten:** Browser dürfen fremde Seiten nicht direkt lesen. Klappt der direkte Weg nicht, holt der kostenlose Dienst [cors.dev](https://cors.dev/docs) die öffentliche Seite. Er erfährt nur ihre Adresse. Fällt er aus, genügt eine geänderte Zeile in `src/import/load.ts`, oder ein eigener kostenloser Cloudflare Worker.
- **Instagram:** Automatisches Auslesen verbieten die Nutzungsbedingungen (4.2), die offizielle Einbettung (oEmbed) darf nur anzeigen. Deshalb zeigt die App den Beitrag in dieser Einbettung, und der Nutzer kopiert den Text selbst. `canLoad` verhindert, dass Instagram und ähnliche Dienste je abgerufen werden. Private Beiträge und nur gesprochene Rezepte gehen nicht.
- **Teilen-Menü:** Das iPhone kann einer Web-App nichts direkt schicken. Mit einem Kurzbefehl ginge es über die Zwischenablage, ein Entwurf steht in Commit 295a6a0. Auch eine echte iPhone-App bekäme von Instagram nur den Link.
- **Auswertung mit festen Regeln, ohne KI:** Fehlendes bleibt leer. Nährwerte gelten nur, wenn „pro Portion“ dabeisteht, sonst landen sie in der Notiz.
- **Kontrolle:** Jeder Import öffnet den Editor. Gespeichert wird erst dort. Nur ein gemerkter Link wird sofort als Entwurf (`draft`) gespeichert.
- **Texterkennung:** Tesseract.js mit eigenen Dateien (5 MB). Sie werden bei der ersten Benutzung geladen und bleiben dann offline verfügbar.

## 7. Einkaufsliste und Angebote (26.12.2026)

- **Bedarf:** Zählt, was für heute und die nächsten sechs Tage geplant und noch nicht gegessen ist. Gegessenes wird vom abgehakten Vorrat abgezogen.
- **Zusammenrechnen:** Nach Name und Einheit. Umgerechnet wird nur, was immer stimmt (kg in g, l in ml). Einzahl und Mehrzahl stehen in `src/data/groceries.ts`.
- **Angebote:** Ein Knopf öffnet die passende Seite bei kaufDA. Eine kostenlose offizielle Schnittstelle gibt es nach unserer Suche nicht. Die [Nutzungsbedingungen](https://www.kaufda.de/AGB) (3e, Stand 24.09.2026) erlauben Links ausdrücklich, das Kopieren der Daten aber weitgehend nicht.
- **Geprüfte Namen:** kaufDA hat nicht für jedes Wort eine Seite. Der Knopf erscheint nur bei Lebensmitteln aus der Liste in `groceries.ts`.
- **Datenschutz:** Die App übergibt nur die Adresse der Seite, keinen Ort und keine Herkunftsadresse. Den Ort stellt man bei kaufDA ein.

## 8. Zutaten aus einer Auswahl (26.12.2026)

- **Grund:** Tim möchte möglichst nur Zutaten eingeben können, für die Kalorien hinterlegt sind.
- **Auswahl:** `src/data/suggest.ts` bietet oft Verwendetes, zehn Gruppen und die Suche über alle BLS-Einträge. Freie Eingabe gibt es beim Hinzufügen nicht mehr. Es erscheinen nur Einheiten, aus denen sich ein Gewicht ergibt.
- **Auswege:** Was fehlt, legt der Nutzer als eigenes Lebensmittel mit mindestens den Kalorien an. Gewürze ohne BLS-Eintrag stehen in der Auswahl, zählen nicht mit und sind so beschriftet.
- **Import, eingefügte Listen und ältere Rezepte** dürfen weiter Zutaten ohne Nährwerte enthalten, damit nichts verloren geht. Der Editor bietet dafür „Zuordnen“ an.
