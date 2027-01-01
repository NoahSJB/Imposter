import { categories, totalWordCount } from '../data'
import { isIos, isStandalone, useInstallPrompt } from '../lib/install'
import { Button } from './Button'
import { Sheet } from './Sheet'

interface HelpSheetProps {
  open: boolean
  onClose: () => void
}

const rules = [
  'Stellt ein, wie viele mitspielen, wie viele Impostor es gibt, aus welcher Kategorie der Begriff kommt und wie viele Hinweise die Impostor bekommen.',
  'Gebt das Handy in der angezeigten Reihenfolge herum – die App lost sie jede Runde neu aus. Jeder wischt seine Karte nach oben, merkt sich den Inhalt und tippt auf „Weiter“.',
  'Alle sehen denselben Begriff – nur die Impostor nicht. Sie bekommen stattdessen ein bis drei Hinweiswörter.',
  'Reihum nennt jeder ein Wort, das zum Begriff passt, ohne ihn zu verraten. Die Impostor bluffen mit.',
  'Diskutiert, stimmt ab, wen ihr für einen Impostor haltet, und tippt auf „Auflösen“.',
]

export function HelpSheet({ open, onClose }: HelpSheetProps) {
  const { canInstall, install } = useInstallPrompt()
  const installed = open && isStandalone()

  return (
    <Sheet open={open} onClose={onClose} title="So wird gespielt">
      <ol className="mt-5 space-y-3.5">
        {rules.map((rule, index) => (
          <li key={rule} className="flex items-start gap-3 text-[1.0625rem] leading-snug">
            <span
              aria-hidden="true"
              className="display mt-px grid size-7 shrink-0 place-items-center rounded-full bg-royal text-base font-bold text-white"
            >
              {index + 1}
            </span>
            {rule}
          </li>
        ))}
      </ol>

      <h3 className="display mt-7 text-xl font-bold">Wer gewinnt?</h3>
      <p className="mt-1.5 text-[1.0625rem] leading-snug text-ink/80">
        Die Gruppe gewinnt, wenn sie alle Impostor enttarnt. Die Impostor gewinnen, wenn sie unentdeckt
        bleiben – oder den Begriff erraten, nachdem sie aufgeflogen sind.
      </p>

      <h3 className="display mt-7 text-xl font-bold">Mit mehreren Handys</h3>
      <p className="mt-1.5 text-[1.0625rem] leading-snug text-ink/80">
        Wählt oben „Mehrere Handys“. Der Host stellt alles ein, erstellt das Spiel und zeigt Code und
        QR-Code. Alle anderen treten damit bei und sehen auf ihrem Handy nur die eigene Karte. Mit den
        persönlichen QR-Codes ist jedes Handy fest einem Namen zugeordnet. Das Ganze braucht keinen Server:
        Jedes Handy berechnet die Runde aus dem Code.
      </p>

      <h3 className="display mt-7 text-xl font-bold">Mit Timer</h3>
      <p className="mt-1.5 text-[1.0625rem] leading-snug text-ink/80">
        Ist der Timer an, läuft in jeder Runde ein Countdown. Ist die Zeit um, raten die Impostor den
        Begriff – oder ihr stimmt ab, wer der Impostor ist.
      </p>

      <h3 className="display mt-7 text-xl font-bold">Als App aufs Handy</h3>
      <p className="mt-1.5 text-[1.0625rem] leading-snug text-ink/80">
        {installed
          ? 'Impostor ist installiert und funktioniert auch ohne Internet.'
          : canInstall
            ? 'Installiert läuft Impostor im Vollbild und auch ohne Internet.'
            : open && isIos()
              ? 'Tippe in Safari auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Danach läuft Impostor im Vollbild und auch ohne Internet.'
              : 'Öffne das Browser-Menü und wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“. Danach läuft Impostor im Vollbild und auch ohne Internet.'}
      </p>
      {canInstall && !installed && (
        <Button variant="light" className="mt-3 bg-mist! shadow-none!" onClick={() => void install()}>
          App installieren
        </Button>
      )}

      <p className="mt-7 text-sm text-ink/55">
        {totalWordCount.toLocaleString('de-DE')} Begriffe in {categories.length} Kategorien. Alles bleibt auf
        diesem Gerät – es gibt keine Anmeldung und keinen Server.
      </p>

      <Button className="mt-5" onClick={onClose}>
        Verstanden
      </Button>
    </Sheet>
  )
}
