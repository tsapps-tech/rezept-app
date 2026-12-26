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

Noch offen: Haltbarkeit der Daten über Wochen und Import von Rezept-Webseiten über einen Kurzbefehl.
