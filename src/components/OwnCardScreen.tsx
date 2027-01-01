import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import type { MultiSession } from '../game/multiplayer'
import type { Round } from '../types'
import { Button, IconButton } from './Button'
import { CloseIcon, QrIcon } from './icons'
import { CardStack, type Phase } from './RevealScreen'
import { Screen } from './Screen'
import { Sheet } from './Sheet'

interface OwnCardScreenProps {
  session: MultiSession
  round: Round
  /** Host: weiter zur laufenden Runde (Startspieler, Timer, Auflösung) */
  onContinue?: () => void
  /** Mitspieler: zur nächsten bzw. vorherigen Runde wechseln */
  onNextRound?: () => void
  onPreviousRound?: () => void
  /** Host: Code und QR-Code noch einmal zeigen */
  onShowInvite?: () => void
  onLeave: () => void
}

/**
 * Mehrere Handys: die eigene Karte. Jedes Handy zeigt ausschließlich die Karte des Spielers,
 * dem es beim Beitritt zugeordnet wurde – einen Wechsel zu einem anderen Spieler gibt es hier nicht.
 */
export function OwnCardScreen({
  session,
  round,
  onContinue,
  onNextRound,
  onPreviousRound,
  onShowInvite,
  onLeave,
}: OwnCardScreenProps) {
  const [phase, setPhase] = useState<Phase>('covered')
  const [viewed, setViewed] = useState(false)
  const [confirmNext, setConfirmNext] = useState(false)

  const isHost = session.role === 'host'
  const me = round.players[session.seat ?? 0]
  const starter = round.players.find((p) => p.id === round.starterId) ?? round.players[0]
  const hostName = round.players[0].name

  return (
    <Screen className="h-dvh min-h-[36rem]">
      <header className="flex items-center gap-2.5">
        <IconButton aria-label={isHost ? 'Spiel beenden' : 'Spiel verlassen'} onClick={onLeave}>
          <CloseIcon className="size-5" />
        </IconButton>
        <p
          className="display shrink-0 rounded-full bg-white/14 px-4 py-2 text-lg font-bold whitespace-nowrap ring-1 ring-inset ring-white/20"
          data-testid="round-number"
        >
          Runde {session.round}
        </p>
        <p className="ml-auto truncate text-[0.9375rem] text-white/75 max-[379px]:invisible" data-testid="game-code-small">
          Code {session.code}
        </p>
        {onShowInvite && (
          <IconButton aria-label="Code und QR-Code zeigen" onClick={onShowInvite}>
            <QrIcon className="size-5" />
          </IconButton>
        )}
      </header>

      <div className="relative mt-5 min-h-0 flex-1">
        <CardStack
          player={me}
          round={round}
          phase={phase}
          remaining={0}
          onReveal={() => setPhase('revealed')}
          onHidden={() => {
            setViewed(true)
            setPhase('covered')
          }}
        />
      </div>

      <footer className="mt-6 grid min-h-36 content-start">
        <AnimatePresence mode="wait" initial={false}>
          {phase !== 'covered' ? (
            <motion.div
              key="cover"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <Button disabled={phase === 'closing'} onClick={() => setPhase('closing')}>
                Verdecken
              </Button>
            </motion.div>
          ) : !viewed ? (
            <motion.p
              key="intro"
              className="pt-3 text-center text-[1.0625rem] leading-snug text-white/85"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
            >
              {isHost && session.round > 1 ? (
                <>
                  Sag allen: Jetzt auf „Nächste Runde“ tippen.
                  <br />
                  Überall muss <strong className="font-semibold text-white">Runde {session.round}</strong> stehen.
                </>
              ) : (
                <>
                  Nur du schaust jetzt auf dein Handy.
                  <br />
                  Wisch deine Karte nach oben.
                </>
              )}
            </motion.p>
          ) : isHost ? (
            <motion.div
              key="host"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <Button onClick={onContinue}>Weiter zur Runde</Button>
              <p className="mt-2 text-center text-sm leading-snug text-white/70">
                Haben alle ihre Karte gesehen? Dann leg dein Handy in die Mitte.
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="guest"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <p className="text-center text-[1.0625rem] leading-snug text-white/90" data-testid="guest-info">
                <strong className="font-semibold text-white">{starter.name}</strong> beginnt. Aufgelöst wird am
                Handy von {hostName}.
              </p>
              <Button variant="ghost" className="mt-3" onClick={() => setConfirmNext(true)}>
                Nächste Runde
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </footer>

      <Sheet
        open={confirmNext}
        onClose={() => setConfirmNext(false)}
        title={`Runde ${session.round + 1} starten?`}
      >
        <p className="mt-2 text-[1.0625rem] leading-snug text-ink/75">
          Tippe erst, wenn die aktuelle Runde aufgelöst ist. Bei allen muss dieselbe Rundennummer stehen –
          sonst seht ihr unterschiedliche Begriffe.
        </p>
        <div className="mt-6 space-y-2.5">
          <Button
            onClick={() => {
              setConfirmNext(false)
              onNextRound?.()
            }}
          >
            Runde {session.round + 1} starten
          </Button>
          {session.round > 1 && (
            <Button
              variant="light"
              className="bg-mist! shadow-none!"
              onClick={() => {
                setConfirmNext(false)
                onPreviousRound?.()
              }}
            >
              Zurück zu Runde {session.round - 1}
            </Button>
          )}
          <Button variant="light" className="bg-mist! shadow-none!" onClick={() => setConfirmNext(false)}>
            Noch nicht
          </Button>
        </div>
      </Sheet>
    </Screen>
  )
}
