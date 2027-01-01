import type { MultiSession } from '../game/multiplayer'
import { Button, IconButton } from './Button'
import { CloseIcon } from './icons'
import { InvitePanel } from './InvitePanel'
import { Screen } from './Screen'

interface LobbyScreenProps {
  session: MultiSession
  onStart: () => void
  onAbort: () => void
}

/** Nach „Spiel erstellen“: Der Host zeigt Code und QR-Code, bis alle beigetreten sind. */
export function LobbyScreen({ session, onStart, onAbort }: LobbyScreenProps) {
  return (
    <Screen className="pb-36!">
      <header>
        <IconButton aria-label="Spiel beenden" onClick={onAbort}>
          <CloseIcon className="size-5" />
        </IconButton>
      </header>

      <h1 className="display mt-5 text-5xl font-extrabold">Spiel erstellt</h1>
      <p className="mt-3 max-w-[20rem] text-[1.0625rem] leading-snug text-white/85">
        Jetzt treten alle mit ihrem eigenen Handy bei. Starte, sobald jeder drin ist.
      </p>

      <section aria-label="Einladung" className="mt-6 rounded-card bg-white p-4 shadow-card">
        <InvitePanel session={session} id="lobby" />
      </section>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 bg-linear-to-t from-[#1329a6] from-55% to-transparent pt-10">
        <div className="pointer-events-auto mx-auto w-full max-w-md px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <Button onClick={onStart}>Runde 1 starten</Button>
        </div>
      </div>
    </Screen>
  )
}
