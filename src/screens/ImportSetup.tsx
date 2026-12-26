import { ChevronLeft } from 'lucide-react'
import { back } from '../router'
import { RoundButton } from '../ui'

export function ImportSetup() {
  return (
    <>
      <header className="kopf">
        <div><RoundButton label="Zurück" onClick={() => back('rezept-import')}><ChevronLeft /></RoundButton></div>
        <h1 className="titel">Rezepte direkt teilen</h1>
        <p>Richte einmal zwei Kurzbefehle ein. Danach stehen sie im Teilen-Menü deines iPhones.</p>
      </header>
      <div className="inhalt">
        <section className="stapel">
          <h2 className="abschnitt">Für Instagram</h2>
          <ol className="anleitung">
            <li>Öffne die App „Kurzbefehle“ und tippe auf das Plus.</li>
            <li>Suche nacheinander diese Aktionen und tippe sie an: <b>Warten</b>, <b>Bildschirmfoto aufnehmen</b>, <b>Text aus Bild extrahieren</b>, <b>In Zwischenablage kopieren</b>.</li>
            <li>Tippe auf das Info-Zeichen und schalte „Im Share-Sheet anzeigen“ ein.</li>
            <li>Nenne ihn <b>Instagram-Rezept</b> und tippe auf „Fertig“.</li>
          </ol>
          <h3 className="karten-titel">So teilst du</h3>
          <ol className="anleitung">
            <li>Tippe im Beitrag auf „mehr“, damit der ganze Text zu sehen ist.</li>
            <li>Tippe auf „Teilen“, öffne dort das Teilen-Menü des iPhones und wähle <b>Instagram-Rezept</b>.</li>
            <li>Öffne diese App und tippe bei „Rezepte“ auf <b>Geteiltes Rezept einfügen</b>.</li>
          </ol>
          <p className="leise">Instagram gibt beim Teilen nur den Link weiter, deshalb liest der Kurzbefehl den Text vom Bildschirm. Ist der Text länger, scrolle weiter, teile noch einmal und füge den nächsten Teil dazu. Rezepte, die nur im Video gesprochen werden, lassen sich nicht auslesen.</p>
        </section>
        <section className="stapel">
          <h2 className="abschnitt">Für Webseiten</h2>
          <ol className="anleitung">
            <li>Lege in „Kurzbefehle“ einen neuen an. Schalte beim Info-Zeichen „Im Share-Sheet anzeigen“ ein.</li>
            <li>Füge <b>Inhalte von URL abrufen</b> hinzu. Tippe darin auf „URL“ und wähle „Kurzbefehleingabe“.</li>
            <li>Suche nach <b>Base64</b> und füge die Aktion zum Codieren hinzu, danach <b>In Zwischenablage kopieren</b>.</li>
            <li>Nenne ihn <b>Webseiten-Rezept</b> und tippe auf „Fertig“.</li>
          </ol>
          <h3 className="karten-titel">So teilst du</h3>
          <ol className="anleitung">
            <li>Tippe auf der Rezeptseite auf „Teilen“ und wähle <b>Webseiten-Rezept</b>.</li>
            <li>Öffne diese App und tippe bei „Rezepte“ auf <b>Geteiltes Rezept einfügen</b>.</li>
          </ol>
        </section>
        <p className="leise">Beim ersten Mal fragt das iPhone nach Erlaubnis.</p>
      </div>
    </>
  )
}
