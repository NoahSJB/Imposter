import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { playerColor, vibrate } from '../lib/ui'
import type { Round } from '../types'
import { Button, IconButton } from './Button'
import { FitText } from './FitText'
import { CloseIcon } from './icons'
import { Screen } from './Screen'

interface PlayScreenProps {
  round: Round
  onRequestReveal: () => void
  onAbort: () => void
}

const steps = [
  'Reihum nennt jeder ein Wort, das zum Begriff passt.',
  'Diskutiert: Wer hat nur geraten?',
  'Stimmt gemeinsam ab – und löst dann auf.',
]

/** Die Runde läuft: Startspieler wird ausgelost, danach wird geredet, bis jemand auflöst. */
export function PlayScreen({ round, onRequestReveal, onAbort }: PlayScreenProps) {
  const reducedMotion = useReducedMotion()
  const starter = round.players.find((p) => p.id === round.starterId) ?? round.players[0]
  const [shown, setShown] = useState(reducedMotion ? starter : round.players[0])
  const [settled, setSettled] = useState(Boolean(reducedMotion))
  const impostorCount = round.players.filter((p) => p.isImpostor).length

  // Kleines „Glücksrad“: Die Namen laufen durch und werden langsamer, bis der Startspieler feststeht.
  useEffect(() => {
    if (reducedMotion) return

    let step = 0
    let delay = 70
    let timer: ReturnType<typeof setTimeout>

    const tick = () => {
      if (delay > 330) {
        setShown(starter)
        setSettled(true)
        vibrate([14, 40, 24])
        return
      }
      step += 1
      setShown(round.players[step % round.players.length])
      delay *= 1.17
      timer = setTimeout(tick, delay)
    }

    timer = setTimeout(tick, delay)
    return () => clearTimeout(timer)
  }, [reducedMotion, round.players, starter])

  return (
    <Screen className="h-dvh">
      <header className="flex items-center justify-between gap-3">
        <IconButton aria-label="Runde abbrechen" onClick={onAbort}>
          <CloseIcon className="size-5" />
        </IconButton>
        <p
          className="rounded-full px-4 py-2 text-[0.9375rem] font-semibold text-white shadow-soft"
          style={{
            backgroundImage: `linear-gradient(135deg, ${round.category.colors[0]}, ${round.category.colors[1]})`,
          }}
        >
          <span aria-hidden="true">{round.category.emoji}</span> {round.category.name}
        </p>
      </header>

      <div className="flex flex-1 flex-col justify-center py-6">
        <div className="rounded-card bg-white px-6 pt-7 pb-6 text-ink shadow-card">
          <p className="text-[1.0625rem] text-ink/60">{settled ? 'Die Runde eröffnet' : 'Wer fängt an?'}</p>
          <div aria-live="polite" aria-atomic="true" className="mt-1 flex min-h-20 items-center gap-3">
            <motion.span
              aria-hidden="true"
              className="size-5 shrink-0 rounded-full"
              animate={{ backgroundColor: playerColor(shown.id), scale: settled ? [1, 1.5, 1] : 1 }}
              transition={{ duration: settled ? 0.5 : 0.05 }}
            />
            <motion.div
              key={settled ? 'settled' : 'spinning'}
              className="min-w-0 flex-1"
              initial={settled ? { scale: 0.8 } : false}
              animate={{ scale: 1 }}
              style={{ originX: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 16 }}
            >
              <FitText data-testid="starter" data-settled={settled} className="display text-5xl font-extrabold">
                {shown.name}
              </FitText>
            </motion.div>
          </div>
        </div>

        <ol className="mt-7 space-y-3">
          {steps.map((step, index) => (
            <li key={step} className="flex items-start gap-3 text-[1.0625rem] leading-snug text-white/90">
              <span
                aria-hidden="true"
                className="display mt-px grid size-7 shrink-0 place-items-center rounded-full bg-white/16 text-base font-bold"
              >
                {index + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </div>

      <p className="mb-3 text-center text-[0.9375rem] text-white/70">
        {round.players.length} Spieler, davon {impostorCount} Impostor
      </p>
      <Button variant="danger" onClick={onRequestReveal}>
        Auflösen
      </Button>
    </Screen>
  )
}
