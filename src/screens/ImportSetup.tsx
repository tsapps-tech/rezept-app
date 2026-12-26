import { ChevronLeft, Copy } from 'lucide-react'
import type { ReactNode } from 'react'
import { PAGE_SCRIPT } from '../import'
import { back } from '../router'
import { notify, notifyError, RoundButton } from '../ui'

const Steps = ({ children }: { children: ReactNode }) => <ol className="anleitung">{children}</ol>

async function copyScript() {
  try {
    await navigator.clipboard.writeText(PAGE_SCRIPT)
    notify('Skript kopiert')
  } catch {
    notifyError('Das Kopieren hat nicht geklappt. Versuch es noch einmal.')
  }
}

export function ImportSetup() {
  return (
    <>
      <header className="kopf">
        <div><RoundButton label="Zurück" onClick={() => back('rezept-import')}><ChevronLeft /></RoundButton></div>
        <h1 className="titel">Schneller importieren</h1>
        <p>Mit zwei Kurzbefehlen holst du Rezepte aus Instagram und Safari. Du richtest sie einmal in der App „Kurzbefehle“ ein, die auf jedem iPhone ist.</p>
      </header>
      <div className="inhalt">
        <section className="stapel">
          <h2 className="abschnitt">Rezepte aus Instagram</h2>
          <p>Der Kurzbefehl liest den Text, der gerade auf dem Bildschirm steht. Das geht in jeder App und braucht kein Passwort.</p>
          <h3 className="karten-titel">Einrichten</h3>
          <Steps>
            <li>Öffne „Kurzbefehle“ und tippe oben auf das Plus.</li>
            <li>Suche nacheinander diese Aktionen und tippe sie an: <b>Bildschirmfoto aufnehmen</b>, <b>Text aus Bild extrahieren</b>, <b>In Zwischenablage kopieren</b>, <b>Mitteilung anzeigen</b>.</li>
            <li>Tippe oben auf den Namen, wähle „Umbenennen“ und nenne ihn <b>Rezept vom Bildschirm</b>. Tippe auf „Fertig“.</li>
            <li>Öffne die iPhone-Einstellungen: Bedienungshilfen, Tippen, Auf Rückseite tippen, Doppeltippen. Wähle dort <b>Rezept vom Bildschirm</b>.</li>
          </Steps>
          <h3 className="karten-titel">Benutzen</h3>
          <Steps>
            <li>Tippe im Beitrag auf „mehr“, damit der ganze Text zu sehen ist.</li>
            <li>Tippe zweimal hinten auf das iPhone. Beim ersten Mal fragt es nach Erlaubnis.</li>
            <li>Öffne diese App und tippe bei „Neues Rezept“ auf „Kopiertes Rezept einfügen“.</li>
          </Steps>
          <p className="leise">Ist der Text länger als der Bildschirm, füge den ersten Teil ein, scrolle in Instagram weiter und wiederhole das. Doppelte Zeilen entfernt die App. Wird ein Rezept nur im Video gesprochen, lässt es sich nicht auslesen.</p>
        </section>
        <section className="stapel">
          <h2 className="abschnitt">Rezepte von Webseiten</h2>
          <p>Dieser Kurzbefehl liest die Seite, die gerade in Safari offen ist, wenn möglich mit Foto.</p>
          <h3 className="karten-titel">Einrichten</h3>
          <Steps>
            <li>Kopiere das Skript:
              <button className="knopf knopf--zweit knopf--klein" onClick={() => void copyScript()}><Copy size={20} />Skript kopieren</button>
            </li>
            <li>Lege in „Kurzbefehle“ mit dem Plus einen neuen an und füge <b>JavaScript auf Webseite ausführen</b> hinzu. Lösche den Beispieltext darin und setze das Skript ein.</li>
            <li>Füge danach <b>In Zwischenablage kopieren</b> und <b>Mitteilung anzeigen</b> hinzu.</li>
            <li>Nenne ihn <b>Rezept aus Webseite</b>. Prüfe unten beim Info-Zeichen, dass „Im Share-Sheet anzeigen“ eingeschaltet ist.</li>
            <li>Öffne die iPhone-Einstellungen: Apps, Kurzbefehle, Erweitert. Schalte „Ausführen von Skripten erlauben“ ein.</li>
          </Steps>
          <h3 className="karten-titel">Benutzen</h3>
          <Steps>
            <li>Öffne das Rezept in Safari, tippe auf „Teilen“ und dann auf <b>Rezept aus Webseite</b>.</li>
            <li>Öffne diese App und tippe bei „Neues Rezept“ auf „Kopiertes Rezept einfügen“.</li>
          </Steps>
        </section>
      </div>
    </>
  )
}
