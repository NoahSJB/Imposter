import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { playTimerSound } from '../lib/sound'
import { cx, playerColor, vibrate } from '../lib/ui'
import { useWakeLock } from '../lib/useWakeLock'
import type { Round } from '../types'
import { Button, IconButton } from './Button'
import { FitText } from './FitText'
import { CloseIcon, PauseIcon, PlayIcon, QrIcon } from './icons'
import { Screen } from './Screen'

interface PlayScreenProps {
  round: Round
  /** Länge des Countdowns – ohne Angabe läuft die Runde ohne Zeitlimit */
  timerMinutes?: number
  /** Nur bei mehreren Handys: Nummer der Runde, damit alle auf demselben Stand sind */
  roundNumber?: number
  /** Nur bei mehreren Handys: Der Host schaut noch einmal auf seine eigene Karte. */
  onShowCard?: () => void
  /** Nur bei mehreren Handys: Code und QR-Code noch einmal zeigen */
  onShowInvite?: () => void
  onRequestReveal: () => void
  onAbort: () => void
}

const steps = [
  'Reihum nennt jeder ein Wort, das zum Begriff passt.',
  'Diskutiert: Wer hat nur geraten?',
  'Stimmt gemeinsam ab – und löst dann auf.',
]

/** Die Runde läuft: Startspieler wird ausgelost, danach wird geredet, bis jemand auflöst. */
export function PlayScreen({
  round,
  timerMinutes,
  roundNumber,
  onShowCard,
  onShowInvite,
  onRequestReveal,
  onAbort,
}: PlayScreenProps) {
  const reducedMotion = useReducedMotion()
  const starter = round.players.find((p) => p.id === round.starterId) ?? round.players[0]
  const [shown, setShown] = useState(reducedMotion ? starter : round.players[0])
  const [settled, setSettled] = useState(Boolean(reducedMotion))
  const impostorCount = round.players.filter((p) => p.isImpostor).length
  const hasTimer = timerMinutes !== undefined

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
    <Screen className="h-dvh min-h-[34rem]">
      <header className="flex items-center gap-2.5">
        <IconButton aria-label={roundNumber ? 'Spiel beenden' : 'Runde abbrechen'} onClick={onAbort}>
          <CloseIcon className="size-5" />
        </IconButton>
        {roundNumber !== undefined && (
          <p
            className="display shrink-0 rounded-full bg-white/14 px-4 py-2 text-lg font-bold whitespace-nowrap ring-1 ring-inset ring-white/20"
            data-testid="round-number"
          >
            Runde {roundNumber}
          </p>
        )}
        <p
          className="ml-auto min-w-0 truncate rounded-full px-4 py-2 text-[0.9375rem] font-semibold text-white shadow-soft"
          style={{
            backgroundImage: `linear-gradient(135deg, ${round.category.colors[0]}, ${round.category.colors[1]})`,
          }}
        >
          <span aria-hidden="true">{round.category.emoji}</span> {round.category.name}
        </p>
        {onShowInvite && (
          <IconButton aria-label="Code und QR-Code zeigen" onClick={onShowInvite}>
            <QrIcon className="size-5" />
          </IconButton>
        )}
      </header>

      <div className="flex flex-1 flex-col justify-center gap-4 py-5">
        <div className={cx('rounded-card bg-white px-6 text-ink shadow-card', hasTimer ? 'pt-5 pb-4' : 'pt-7 pb-6')}>
          <p className="text-[1.0625rem] text-ink/60">{settled ? 'Die Runde eröffnet' : 'Wer fängt an?'}</p>
          <div
            aria-live="polite"
            aria-atomic="true"
            className={cx('mt-1 flex items-center gap-3', hasTimer ? 'min-h-14' : 'min-h-20')}
          >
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
              <FitText
                data-testid="starter"
                data-settled={settled}
                className={cx('display font-extrabold', hasTimer ? 'text-4xl' : 'text-5xl')}
              >
                {shown.name}
              </FitText>
            </motion.div>
          </div>
        </div>

        {hasTimer ? (
          <Countdown minutes={timerMinutes} active={settled} />
        ) : (
          <ol className="mt-3 space-y-3">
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
        )}
      </div>

      <p className="mb-3 text-center text-[0.9375rem] text-white/70">
        {round.players.length} Spieler, davon {impostorCount} Impostor
      </p>
      <div className="space-y-2.5">
        {onShowCard && (
          <Button variant="ghost" className="min-h-13! text-lg!" onClick={onShowCard}>
            Meine Karte ansehen
          </Button>
        )}
        <Button variant="danger" onClick={onRequestReveal}>
          Auflösen
        </Button>
      </div>
    </Screen>
  )
}

interface CountdownProps {
  minutes: number
  /** Der Countdown startet erst, wenn der Startspieler feststeht. */
  active: boolean
}

function formatTime(ms: number): string {
  const seconds = Math.ceil(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/**
 * Countdown der Runde. Gerechnet wird mit der Uhrzeit des Endes statt mit mitgezählten Sekunden –
 * so stimmt die Zeit auch, wenn das Handy zwischendurch gesperrt war.
 */
function Countdown({ minutes, active }: CountdownProps) {
  const totalMs = minutes * 60_000
  const [remaining, setRemaining] = useState(totalMs)
  const [paused, setPaused] = useState(false)
  const remainingRef = useRef(totalMs)
  const done = remaining <= 0
  const running = active && !paused && !done
  const lastSeconds = !done && remaining <= 10_000

  useWakeLock(active && !done)

  useEffect(() => {
    if (!running) return
    const endsAt = Date.now() + remainingRef.current
    const update = () => {
      const left = Math.max(0, endsAt - Date.now())
      remainingRef.current = left
      setRemaining(left)
    }
    const interval = setInterval(update, 200)
    // Beim Zurückkehren aus dem Hintergrund sofort nachziehen, nicht erst beim nächsten Takt.
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', update)
    }
  }, [running])

  useEffect(() => {
    if (!done) return
    vibrate([220, 120, 220, 120, 420])
    playTimerSound()
  }, [done])

  return (
    <motion.section
      aria-label="Timer"
      data-testid="countdown"
      data-state={done ? 'done' : !active ? 'waiting' : paused ? 'paused' : 'running'}
      className="overflow-hidden rounded-card px-6 pt-5 pb-6 text-white shadow-card"
      animate={{ backgroundColor: done ? '#ff5470' : lastSeconds ? '#d9415f' : '#101f7a' }}
      transition={{ duration: 0.4 }}
    >
      {done ? (
        <motion.div
          role="alert"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 18 }}
        >
          <h2 className="display text-5xl font-extrabold">Zeit um!</h2>
          <p className="mt-2 text-[1.0625rem] leading-snug">
            Kennen die Impostor den Begriff schon? Dann raten sie jetzt. Wenn nicht, stimmt ihr ab: Wer ist
            der Impostor?
          </p>
        </motion.div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-4">
            <p
              role="timer"
              aria-label={`Noch ${formatTime(remaining)} Minuten`}
              data-testid="countdown-time"
              className="display text-7xl leading-none font-extrabold tabular-nums"
            >
              {formatTime(remaining)}
            </p>
            <IconButton
              aria-label={paused ? 'Timer fortsetzen' : 'Timer anhalten'}
              disabled={!active}
              className="size-14! bg-white/16! disabled:opacity-40"
              onClick={() => setPaused((value) => !value)}
            >
              {paused ? <PlayIcon className="size-6" /> : <PauseIcon className="size-6" />}
            </IconButton>
          </div>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/18" aria-hidden="true">
            <div
              className="h-full rounded-full bg-sun transition-[width] duration-200 ease-linear"
              style={{ width: `${(remaining / totalMs) * 100}%` }}
            />
          </div>
          <p className="mt-3 text-[0.9375rem] text-white/75">
            {!active
              ? 'Die Zeit läuft, sobald feststeht, wer anfängt.'
              : paused
                ? 'Angehalten.'
                : 'Ist die Zeit um, wird abgestimmt.'}
          </p>
        </>
      )}
    </motion.section>
  )
}
