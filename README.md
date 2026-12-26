# Rezept-App

Private Web-App für Rezepte und Ernährung. Derzeit enthält sie nur eine Testseite, die prüft, ob das iPhone alles Nötige kann.

- `npm ci` lädt die Bausteine herunter.
- `npm run dev` startet die Vorschau auf dem eigenen Rechner.
- `npm run build` baut die fertige Seite in den Ordner `dist`.

Jede Änderung auf `main` wird automatisch über GitHub Pages veröffentlicht. Alle Eingaben bleiben auf dem Gerät.

Bausteine: React, Vite, Dexie, zxing-wasm, Tesseract.js. Produktdaten: [Open Food Facts](https://world.openfoodfacts.org) (ODbL).
