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

Noch offen: Haltbarkeit der Daten über Wochen und Import über die Kurzbefehle (Abschnitt 5).

## 3. Datenmodell und Sicherung (26.12.2026)

Der vollständige Plan steht in [datenmodell.md](datenmodell.md).

- **Tagebuch:** Jeder Eintrag enthält eine Kopie der damaligen Nährwerte. Spätere Änderungen an Rezepten oder Lebensmitteln wirken nicht zurück.
- **Nährwerte:** Unbekannte Werte zählen nie als 0. Geschätztes bleibt bis in die Tagessumme gekennzeichnet.
- **Lebensmittel:** Grundlage sind Bundeslebensmittelschlüssel 4.0 (CC BY 4.0) und Open Food Facts (ODbL), beide kostenlos mit Namensnennung.
- **Sicherung:** Eine ZIP-Datei mit Daten und Fotos gehört in die erste Version.

## 4. Grundgerüst (26.12.2026)

- **Umfang:** Heute, Rezepte, Tagebuch, Plan, Verlauf, Ziele und Sicherung arbeiten mit echten Eingaben. Beispieldaten gibt es nicht. Zutaten, Kochmodus, Import, Barcode, Lebensmittelsuche und Einkaufsliste kommen später.
- **Navigation:** Eigener kleiner Router über den Adressteil nach `#`, weil GitHub Pages nur eine Seite ausliefert. Beim Öffnen eines Rezepts wächst das Foto aus der Karte (View Transitions).
- **Rezepte im Speicher:** Alle Rezepte werden beim Start geladen, Fotos erst bei Bedarf. Das ist bei einigen hundert Rezepten unproblematisch.
- **Darstellung (Hell/Dunkel):** Liegt in `localStorage` statt in der Datenbank, damit die Farben vor dem ersten Bild stimmen. Sie ist deshalb nicht in der Sicherung.
- **Sicherung in zwei Schritten:** Erst Datei erstellen, dann speichern. Das iPhone erlaubt den Teilen-Dialog nur direkt nach einem Tippen.
- **Barcode:** `src/scanner.ts` ist auf dem iPhone geprüft, aber noch nicht eingebunden.
- **Neue Bausteine:** fflate (MIT), lucide-react (ISC). Nur zum Testen: vitest (MIT), fake-indexeddb (Apache 2.0).
- **Voraussetzung:** Safari ab 17.5, Chrome und Edge ab 123, Firefox ab 125 wegen `light-dark()` und Popover.

## 5. Rezeptimport (26.12.2026)

- **Übergabe über die Zwischenablage:** Das iPhone kann einer Web-App auf dem Home-Bildschirm nichts über „Teilen“ schicken, und ein Link öffnet Safari mit getrenntem Speicher. Deshalb kopieren die Kurzbefehle nur, eingefügt wird in der App.
- **Instagram:** Der Text kommt vom Bildschirm des Nutzers, per Kopieren oder Bildschirmfoto. Die App ruft Instagram nie selbst ab und braucht kein Passwort. Rezepte, die nur im Video gesprochen werden, lassen sich nicht lesen.
- **Webseiten:** Ein Skript im Kurzbefehl liest die geöffnete Safari-Seite (`PAGE_SCRIPT` in `src/import/page.ts`). Es liefert Rohdaten, ausgewertet wird in der App. Einmal eingerichtete Skripte lassen sich nicht aktualisieren, deshalb muss `readPage` alte Fassungen weiter verstehen.
- **Auswertung mit festen Regeln, ohne KI:** Fehlendes bleibt leer. Nährwerte gelten nur, wenn „pro Portion“ dabeisteht, sonst landen sie in der Notiz.
- **Kontrolle:** Jeder Import öffnet den Editor. Gespeichert wird erst dort. Nur ein gemerkter Link wird sofort als Entwurf (`draft`) gespeichert.
- **Texterkennung:** Tesseract.js mit eigenen Dateien (5 MB). Sie werden bei der ersten Benutzung geladen und bleiben dann offline verfügbar.
