import { motion } from 'framer-motion'
import { initial, playerColor } from '../lib/ui'
import type { Round } from '../types'
import { Button, IconButton } from './Button'
import { CloseIcon } from './icons'
import { Screen } from './Screen'

interface ReadyScreenProps {
  round: Round
  onStart: () => void
  onAbort: () => void
}

/** Alle Karten sind wieder verdeckt – jetzt kann das Handy in die Mitte. */
export function ReadyScreen({ round, onStart, onAbort }: ReadyScreenProps) {
  return (
    <Screen className="h-dvh">
      <header>
        <IconButton aria-label="Runde abbrechen" onClick={onAbort}>
          <CloseIcon className="size-5" />
        </IconButton>
      </header>

      <div className="flex flex-1 flex-col justify-center">
        <ul className="flex flex-wrap gap-2" aria-label="Mitspieler">
          {round.players.map((player, index) => (
            <motion.li
              key={player.id}
              title={player.name}
              className="display grid size-12 place-items-center rounded-full text-xl font-extrabold text-ink shadow-soft"
              style={{ backgroundColor: playerColor(player.id) }}
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.1 + index * 0.04 }}
            >
              <span aria-hidden="true">{initial(player.name)}</span>
              <span className="sr-only">{player.name}</span>
            </motion.li>
          ))}
        </ul>
        <h1 className="display mt-7 text-6xl font-extrabold">Alle wissen Bescheid</h1>
        <p className="mt-4 max-w-[19rem] text-lg leading-snug text-white/85">
          Legt das Handy in die Mitte. Gleich erfahrt ihr, wer die Runde eröffnet.
        </p>
      </div>

      <Button onClick={onStart}>Spiel starten</Button>
    </Screen>
  )
}
