import { animate, AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { cx, initial, joinList, nameSizeClass, playerColor, vibrate, wordSizeClass } from '../lib/ui'
import type { Player, Round } from '../types'
import { Button, IconButton } from './Button'
import { FitText } from './FitText'
import { ChevronUpIcon, CloseIcon, MaskIcon } from './icons'
import { Screen } from './Screen'

interface RevealScreenProps {
  round: Round
  /** Alle Karten wurden angesehen und wieder verdeckt. */
  onDone: () => void
  onAbort: () => void
}

export type Phase = 'covered' | 'revealed' | 'closing'

/** So weit (in Pixeln) oder so schnell (Pixel pro Sekunde) muss gewischt werden, damit die Karte aufgeht. */
const SWIPE_DISTANCE = 90
const SWIPE_VELOCITY = 450
/** Ein schneller Wisch muss mindestens so weit gehen – sonst würde schon ein zittriger Tipper aufdecken. */
const SWIPE_MIN_FLICK = 24

const iosEase = [0.32, 0.72, 0, 1] as const

/** Reihum deckt jeder seine Karte auf: Name → hochwischen → Rolle → „Weiter“ verdeckt wieder. */
export function RevealScreen({ round, onDone, onAbort }: RevealScreenProps) {
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>('covered')
  // Das Handy wandert in zufälliger Reihenfolge (round.order) – jede Runde anders, nicht nach Namensliste.
  const sequence = useMemo(() => round.order.map((id) => round.players[id]), [round])
  const total = sequence.length
  const player = sequence[index]

  function handleHidden() {
    if (index + 1 >= total) {
      onDone()
      return
    }
    setPhase('covered')
    setIndex(index + 1)
  }

  return (
    <Screen className="h-dvh min-h-[34rem]">
      <header className="flex items-center gap-4">
        <IconButton aria-label="Runde abbrechen" onClick={onAbort}>
          <CloseIcon className="size-5" />
        </IconButton>
        <div
          className="flex flex-1 gap-1"
          role="progressbar"
          aria-label="Fortschritt"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={index + 1}
          aria-valuetext={`Spieler ${index + 1} von ${total}`}
        >
          {sequence.map((p, i) => (
            <span key={p.id} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
              <motion.span
                className="block h-full rounded-full bg-white"
                initial={false}
                animate={{ width: i < index ? '100%' : i === index ? (phase === 'covered' ? '35%' : '100%') : '0%' }}
                transition={{ type: 'spring', stiffness: 260, damping: 30 }}
              />
            </span>
          ))}
        </div>
        <p className="display min-w-11 text-right text-xl font-bold tabular-nums" data-testid="progress">
          {index + 1}/{total}
        </p>
      </header>

      <div className="relative mt-5 min-h-0 flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <CardStack
            key={player.id}
            player={player}
            round={round}
            phase={phase}
            remaining={total - index - 1}
            onReveal={() => setPhase('revealed')}
            onHidden={handleHidden}
          />
        </AnimatePresence>
      </div>

      <footer className="mt-6 grid h-24 content-start">
        <AnimatePresence mode="wait" initial={false}>
          {phase === 'covered' ? (
            <motion.p
              key={`hint-${player.id}`}
              className="self-center pt-3 text-center text-[1.0625rem] leading-snug text-white/85"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
            >
              Gib das Handy an <strong className="font-semibold text-white">{player.name}</strong>.
              <br />
              Alle anderen schauen weg.
            </motion.p>
          ) : (
            <motion.div
              key={`next-${player.id}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <Button disabled={phase === 'closing'} onClick={() => setPhase('closing')}>
                Weiter
              </Button>
              <p className="mt-2 truncate text-center text-sm text-white/70">
                Verdeckt deine Karte für {index + 1 < total ? sequence[index + 1].name : 'alle'}.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </footer>
    </Screen>
  )
}

interface CardStackProps {
  player: Player
  round: Round
  phase: Phase
  /** Wie viele Spieler danach noch dran sind – so viele Karten lugen unten hervor (höchstens zwei). */
  remaining: number
  onReveal: () => void
  onHidden: () => void
}

/** Rollenkarte unten, verdeckte Karte obenauf. Die obere lässt sich nach oben wegwischen. */
export function CardStack({ player, round, phase, remaining, onReveal, onHidden }: CardStackProps) {
  const y = useMotionValue(0)
  const rotate = useTransform(y, [-420, 0], [-5, 0])
  const roleScale = useTransform(y, [-240, 0], [1, 0.93])
  const hintOpacity = useTransform(y, [-90, 0], [0, 1])
  const dragStartedAt = useRef(0)
  const onHiddenRef = useRef(onHidden)
  useEffect(() => {
    onHiddenRef.current = onHidden
  })

  // „Weiter“ gedrückt → die Karte fährt wieder herunter und verdeckt alles, erst dann geht es weiter.
  useEffect(() => {
    if (phase !== 'closing') return
    let cancelled = false
    const controls = animate(y, 0, {
      duration: 0.3,
      ease: iosEase,
      onComplete: () => {
        if (!cancelled) onHiddenRef.current()
      },
    })
    return () => {
      cancelled = true
      controls.stop()
    }
  }, [phase, y])

  function reveal() {
    if (phase !== 'covered') return
    vibrate(12)
    onReveal()
    void animate(y, -window.innerHeight, { type: 'spring', stiffness: 210, damping: 30 })
  }

  function nudge() {
    if (phase !== 'covered' || y.get() !== 0) return
    void animate(y, [0, -34, 0], { duration: 0.45, ease: 'easeOut' })
  }

  return (
    <motion.div
      className="absolute inset-0"
      initial={{ opacity: 0, x: 64, rotate: 3 }}
      animate={{ opacity: 1, x: 0, rotate: 0, transition: { duration: 0.3, ease: iosEase } }}
      exit={{ opacity: 0, x: -64, rotate: -3, transition: { duration: 0.18, ease: 'easeIn' } }}
    >
      {remaining >= 2 && (
        <div aria-hidden="true" className="absolute inset-x-9 -bottom-4.5 h-24 rounded-card bg-white/15" />
      )}
      {remaining >= 1 && (
        <div aria-hidden="true" className="absolute inset-x-4.5 -bottom-2.5 h-24 rounded-card bg-white/30" />
      )}

      <motion.div className="absolute inset-0" style={{ scale: roleScale }}>
        <RoleCard player={player} round={round} hidden={phase === 'covered'} />
      </motion.div>

      <motion.div
        role="button"
        tabIndex={phase === 'covered' ? 0 : -1}
        aria-label={`Karte von ${player.name} aufdecken`}
        aria-hidden={phase === 'revealed'}
        data-testid="cover-card"
        className="absolute inset-0 flex touch-none flex-col items-center overflow-hidden rounded-card bg-white px-6 pt-10 pb-7 text-ink shadow-card outline-offset-4 short:pt-7 short:pb-5"
        style={{ y, rotate }}
        drag={phase === 'covered' ? 'y' : false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 1, bottom: 0.06 }}
        dragTransition={{ bounceStiffness: 420, bounceDamping: 30 }}
        whileDrag={{ cursor: 'grabbing' }}
        onDragStart={() => {
          dragStartedAt.current = performance.now()
        }}
        onDragEnd={(_, info) => {
          // Ein kurzer, schneller Wisch zählt genauso wie ein langer, langsamer.
          const elapsed = Math.max(performance.now() - dragStartedAt.current, 16)
          const averageVelocity = (info.offset.y / elapsed) * 1000
          const flicked =
            info.offset.y < -SWIPE_MIN_FLICK && Math.min(info.velocity.y, averageVelocity) < -SWIPE_VELOCITY
          if (info.offset.y < -SWIPE_DISTANCE || flicked) reveal()
        }}
        onTap={nudge}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowUp') {
            event.preventDefault()
            reveal()
          }
        }}
      >
        <Confetti accent={playerColor(player.id)} />

        <span
          aria-hidden="true"
          className="display relative grid size-24 shrink-0 place-items-center rounded-full text-5xl font-extrabold shadow-soft short:size-16 short:text-3xl"
          style={{ backgroundColor: playerColor(player.id) }}
        >
          {initial(player.name)}
        </span>

        <div className="relative flex min-h-0 w-full flex-1 flex-col items-center justify-center text-center">
          <FitText className={cx('display font-extrabold', nameSizeClass(player.name))} data-testid="cover-name">
            {player.name}
          </FitText>
          <p className="mt-3 text-[1.0625rem] text-ink/60 short:hidden">Nur du darfst jetzt draufschauen.</p>
        </div>

        <motion.div className="relative flex flex-col items-center text-royal" style={{ opacity: hintOpacity }}>
          <motion.span
            aria-hidden="true"
            animate={{ y: [0, -9, 0] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          >
            <ChevronUpIcon className="size-8" />
          </motion.span>
          <p className="text-[1.0625rem] font-semibold">Karte nach oben wischen</p>
        </motion.div>
      </motion.div>
    </motion.div>
  )
}

interface RoleCardProps {
  player: Player
  round: Round
  /** Solange die Karte verdeckt ist, bleibt der Inhalt auch für Screenreader verborgen. */
  hidden: boolean
}

export function RoleCard({ player, round, hidden }: RoleCardProps) {
  const teammates = round.players.filter((p) => p.isImpostor && p.id !== player.id).map((p) => p.name)

  if (player.isImpostor) {
    return (
      <article
        aria-hidden={hidden}
        data-testid="role-card"
        data-role="impostor"
        className="flex h-full flex-col overflow-x-hidden overflow-y-auto rounded-card bg-linear-to-br from-[#ff6a5c] via-coral to-[#c2188c] px-6 pt-8 pb-7 text-white shadow-card short:pt-6 short:pb-5"
      >
        <MaskIcon className="h-12 w-auto shrink-0 self-start text-white short:h-8 tiny:hidden" />
        <h2 className="display mt-5 text-5xl font-extrabold short:mt-3 short:text-4xl tiny:mt-0">Du bist Impostor</h2>
        {/* Auf sehr kleinen Displays zählt jeder Pixel für die Hinweise – dort entfällt der Erklärtext. */}
        <p className="mt-2 text-[1.0625rem] leading-snug text-white/85 short:text-[0.9375rem] tiny:hidden">
          Du kennst den Begriff nicht. Bluffe dich durch –{' '}
          {round.hints.length === 1 ? 'dieser Hinweis hilft' : 'diese Hinweise helfen'} dir.
        </p>

        <ul
          className="mt-5 mb-3 flex flex-wrap gap-2 short:mt-3"
          aria-label={round.hints.length === 1 ? 'Dein Hinweis' : 'Deine Hinweise'}
        >
          {round.hints.map((hint) => (
            <li
              key={hint}
              data-testid="hint"
              className="display rounded-[1.4rem] bg-white px-4 py-2 text-xl leading-tight font-bold text-[#b0124f] short:py-1.5 short:text-lg"
            >
              {hint}
            </li>
          ))}
        </ul>

        <p
          className="mt-auto shrink-0 rounded-control bg-black/15 px-4 py-3 text-[1.0625rem] leading-snug short:py-2.5 short:text-[0.9375rem]"
          data-testid="teammates"
        >
          {teammates.length === 0 ? (
            'Du bist allein unterwegs.'
          ) : (
            <>
              Mit dir im Team: <strong className="font-semibold">{joinList(teammates)}</strong>
            </>
          )}
        </p>
      </article>
    )
  }

  return (
    <article
      aria-hidden={hidden}
      data-testid="role-card"
      data-role="crew"
      className="flex h-full flex-col overflow-x-hidden overflow-y-auto rounded-card bg-linear-to-br from-[#2fe0b3] via-[#12b7a4] to-[#0b86b3] px-6 pt-8 pb-7 text-white shadow-card short:pt-6 short:pb-5"
    >
      <p className="text-[1.0625rem] font-medium text-white/85">
        <span aria-hidden="true">{round.category.emoji}</span> {round.category.name}
      </p>
      <div className="flex min-h-0 flex-1 flex-col justify-center py-3">
        <p className="text-[1.0625rem] text-white/85">Der geheime Begriff</p>
        <FitText
          as="h2"
          lang="de"
          data-testid="secret-word"
          className={cx('display mt-1 font-extrabold', wordSizeClass(round.word))}
        >
          {round.word}
        </FitText>
      </div>
      <p className="rounded-control bg-black/12 px-4 py-3 text-[1.0625rem] leading-snug short:py-2.5 short:text-[0.9375rem]">
        Zeig, dass du ihn kennst – aber verrate ihn nicht.
      </p>
    </article>
  )
}

/**
 * Konfetti am oberen und unteren Kartenrand. Die beiden Gruppen sind an ihren Kanten verankert,
 * damit die Mitte – dort steht der Name – auf jeder Displaygröße frei bleibt.
 * Die Formen in Spielerfarbe helfen, die eigene Karte wiederzuerkennen.
 */
function Confetti({ accent }: { accent: string }) {
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 342 190"
        className="pointer-events-none absolute inset-x-0 top-0 w-full"
      >
        <circle cx="40" cy="58" r="15" fill={accent} />
        <circle cx="302" cy="50" r="11" fill="none" stroke="#2b59ff" strokeWidth="6" />
        <rect x="262" y="120" width="46" height="13" rx="6.5" fill="#ffc83d" transform="rotate(-32 285 126)" />
        <path d="M30 132l22 6-16 17z" fill="#21d4a8" />
        <circle cx="108" cy="24" r="6" fill="#ffc83d" />
        <circle cx="322" cy="176" r="6" fill="#ff5470" />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 342 180"
        className="pointer-events-none absolute inset-x-0 bottom-0 w-full tiny:hidden"
      >
        <path d="M300 14v26M287 27h26" stroke="#8b5cf6" strokeWidth="7" strokeLinecap="round" />
        <rect x="18" y="26" width="44" height="13" rx="6.5" fill="#2b59ff" transform="rotate(24 40 32)" />
        <circle cx="310" cy="92" r="16" fill="#21d4a8" />
        <circle cx="32" cy="112" r="13" fill="none" stroke="#ffc83d" strokeWidth="6" />
        <path d="M292 138l26 2-15 21z" fill="#ff5470" />
        <path d="M18 162h22" stroke={accent} strokeWidth="7" strokeLinecap="round" />
      </svg>
    </>
  )
}
