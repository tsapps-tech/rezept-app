# Rezept-App

Kochbuch und Ernährungstagebuch als Web-App für iPhone und PC. Läuft ohne Internet und ohne Anmeldung, alle Eingaben bleiben auf dem Gerät.

**Öffnen:** https://tsapps-tech.github.io/rezept-app/

## Befehle

- `npm ci` lädt die Bausteine herunter.
- `npm run dev` startet die Vorschau auf dem eigenen Rechner.
- `npm test` prüft Datenhaltung und Berechnungen.
- `npm run build` baut die fertige App in den Ordner `dist`.

Jede Änderung auf `main` wird geprüft und automatisch über GitHub Pages veröffentlicht.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/data` | Datenmodell, Datenbank, Berechnungen, Sicherung. Ansichten lesen und schreiben nur über `store.ts`. |
| `src/screens` | Ansichten und Eingabeblätter |
| `src/ui.tsx`, `src/style.css` | Bausteine und Farben des Designsystems |
| `docs` | [Datenmodell](docs/datenmodell.md) und [technische Entscheidungen](docs/technische-entscheidungen.md) |

Bausteine: React, Vite, fflate (MIT), Dexie (Apache 2.0), Lucide (ISC), Source Serif 4 und Source Sans 3 (SIL OFL 1.1).
