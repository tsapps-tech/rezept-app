import { ChevronLeft, Download } from 'lucide-react'
import { back } from '../router'
import { RoundButton } from '../ui'

/** Vollständige Adresse, damit der Link auch aus der App auf dem Home-Bildschirm in Safari aufgeht. */
const SHORTCUT = new URL('An-Rezept-App.shortcut', document.baseURI).href

export function ImportSetup() {
  return (
    <>
      <header className="kopf">
        <div><RoundButton label="Zurück" onClick={() => back('rezept-import')}><ChevronLeft /></RoundButton></div>
        <h1 className="titel">Rezepte direkt teilen</h1>
        <p>Danach steht im Teilen-Menü deines iPhones „An Rezept-App“, in Instagram und in jedem Browser.</p>
      </header>
      <div className="inhalt">
        <section className="stapel">
          <h2 className="abschnitt">Einmal einrichten</h2>
          <ol className="anleitung">
            <li>Lade den Kurzbefehl und öffne die Datei. Die App „Kurzbefehle“ geht auf.
              <a className="knopf knopf--klein" href={SHORTCUT} target="_blank" rel="noopener"><Download size={20} />Kurzbefehl laden</a>
            </li>
            <li>Tippe dort auf „Kurzbefehl hinzufügen“.</li>
          </ol>
        </section>
        <section className="stapel">
          <h2 className="abschnitt">So teilst du</h2>
          <ol className="anleitung">
            <li>In Instagram: Tippe zuerst auf „mehr“, damit der ganze Text zu sehen ist. Auf Webseiten ist das nicht nötig.</li>
            <li>Tippe auf „Teilen“ und wähle <b>An Rezept-App</b>. In Instagram findest du das iPhone-Menü ganz rechts unter „Mehr“ oder „Teilen auf“.</li>
            <li>Öffne diese App und tippe bei „Rezepte“ auf <b>Geteiltes Rezept einfügen</b>.</li>
          </ol>
          <p className="leise">Beim ersten Mal fragt das iPhone mehrmals nach Erlaubnis. Instagram gibt beim Teilen nur den Link weiter, deshalb liest der Kurzbefehl den Text vom Bildschirm. Rezepte, die nur im Video gesprochen werden, lassen sich nicht auslesen.</p>
        </section>
      </div>
    </>
  )
}
