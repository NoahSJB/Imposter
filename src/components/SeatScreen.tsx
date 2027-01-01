import { motion } from 'framer-motion'
import { defaultName } from '../game/logic'
import type { MultiSession } from '../game/multiplayer'
import { initial, playerColor } from '../lib/ui'
import { IconButton } from './Button'
import { ArrowLeftIcon } from './icons'
import { Screen } from './Screen'

interface SeatScreenProps {
  session: MultiSession
  onChoose: (seat: number) => void
  onBack: () => void
}

/**
 * „Wer bist du?“ – wird einmal pro Spiel gefragt. Danach ist dieses Handy fest diesem Spieler
 * zugeordnet und zeigt nur noch dessen Karte.
 */
export function SeatScreen({ session, onChoose, onBack }: SeatScreenProps) {
  const { names, config } = session
  const seats = Array.from({ length: config.playerCount }, (_, seat) => seat)

  return (
    <Screen>
      <header>
        <IconButton aria-label="Spiel verlassen" onClick={onBack}>
          <ArrowLeftIcon className="size-5" />
        </IconButton>
      </header>

      <h1 className="display mt-6 text-5xl font-extrabold">Wer bist du?</h1>
      <p className="mt-3 max-w-[20rem] text-[1.0625rem] leading-snug text-white/85">
        {names
          ? 'Tippe auf deinen Namen. Danach zeigt dieses Handy nur noch deine eigene Karte.'
          : 'Tippe auf deine Nummer – sie steht auf dem Handy des Hosts. Danach zeigt dieses Handy nur noch deine eigene Karte.'}
      </p>

      <ul className="mt-6 space-y-2.5 pb-4">
        {seats.map((seat) => {
          const name = names?.[seat] ?? defaultName(seat)
          const isHost = seat === 0
          return (
            <li key={seat}>
              <motion.button
                type="button"
                disabled={isHost}
                whileTap={{ scale: 0.97 }}
                onClick={() => onChoose(seat)}
                className="flex min-h-16 w-full items-center gap-3 rounded-panel bg-white px-3 text-left text-ink shadow-soft disabled:bg-white/20 disabled:text-white/70 disabled:shadow-none"
              >
                <span
                  aria-hidden="true"
                  className="display grid size-10 shrink-0 place-items-center rounded-full text-lg font-extrabold text-ink"
                  style={{ backgroundColor: playerColor(seat) }}
                >
                  {names ? initial(name) : seat + 1}
                </span>
                <span className="display min-w-0 flex-1 truncate text-2xl font-bold">{name}</span>
                {isHost && <span className="pr-2 text-[0.9375rem] font-medium">Host</span>}
              </motion.button>
            </li>
          )
        })}
      </ul>
    </Screen>
  )
}
