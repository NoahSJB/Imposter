import { motion } from 'framer-motion'
import { cx, joinList, wordSizeClass } from '../lib/ui'
import type { Round } from '../types'
import { Button } from './Button'
import { FitText } from './FitText'
import { MaskIcon } from './icons'
import { Screen } from './Screen'

interface ResultScreenProps {
  round: Round
  onNewRound: () => void
  onChangeSettings: () => void
  /** Beschriftungen – bei mehreren Handys heißt es „Nächste Runde“ und „Spiel beenden“. */
  newRoundLabel?: string
  settingsLabel?: string
  /** Kurzer Hinweis über den Schaltflächen */
  note?: string
}

/** Auflösung: der Begriff, die Impostor und die Hinweise, die sie hatten. */
export function ResultScreen({
  round,
  onNewRound,
  onChangeSettings,
  newRoundLabel = 'Neue Runde',
  settingsLabel = 'Einstellungen ändern',
  note,
}: ResultScreenProps) {
  const impostors = round.players.filter((p) => p.isImpostor).map((p) => p.name)

  return (
    <Screen>
      <h1 className="display pt-3 text-5xl font-extrabold">Aufgelöst</h1>

      <div className="mt-6 flex flex-1 flex-col gap-3">
        <motion.section
          aria-label="Der Begriff"
          className="rounded-card bg-linear-to-br from-[#2fe0b3] via-[#12b7a4] to-[#0b86b3] px-6 py-6 shadow-card"
          initial={{ opacity: 0, y: 24, rotate: -2 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 24, delay: 0.1 }}
        >
          <p className="text-[1.0625rem] text-white/85">
            Der Begriff aus {round.category.emoji} {round.category.name}
          </p>
          <FitText
            lang="de"
            data-testid="result-word"
            className={cx('display mt-1 font-extrabold', wordSizeClass(round.word))}
          >
            {round.word}
          </FitText>
        </motion.section>

        <motion.section
          aria-label="Die Impostor"
          className="rounded-card bg-linear-to-br from-[#ff6a5c] via-coral to-[#c2188c] px-6 py-6 shadow-card"
          initial={{ opacity: 0, y: 24, rotate: 2 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 24, delay: 0.28 }}
        >
          <div className="flex items-center gap-2.5">
            <MaskIcon className="h-6 w-auto" />
            <p className="text-[1.0625rem] text-white/85">
              {impostors.length === 1 ? 'Geblufft hat' : 'Geblufft haben'}
            </p>
          </div>
          <FitText data-testid="result-impostors" className="display mt-1 text-4xl font-extrabold">
            {joinList(impostors)}
          </FitText>
          <p className="mt-4 text-[1.0625rem] leading-snug text-white/90">
            {round.hints.length === 1 ? 'Der Hinweis war' : 'Die Hinweise waren'}{' '}
            <strong className="font-semibold text-white" data-testid="result-hints">
              {joinList(round.hints)}
            </strong>
            .
          </p>
        </motion.section>
      </div>

      <div className="mt-6 space-y-2.5">
        {note && <p className="pb-1 text-center text-[0.9375rem] leading-snug text-white/80">{note}</p>}
        <Button onClick={onNewRound}>{newRoundLabel}</Button>
        <Button variant="ghost" onClick={onChangeSettings}>
          {settingsLabel}
        </Button>
      </div>
    </Screen>
  )
}
