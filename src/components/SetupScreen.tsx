import { AnimatePresence, motion } from 'framer-motion'
import { useRef } from 'react'
import { categories } from '../data'
import {
  defaultName,
  MAX_HINTS,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MAX_TIMER_MINUTES,
  maxImpostors,
  MIN_HINTS,
  MIN_PLAYERS,
  MIN_TIMER_MINUTES,
} from '../game/logic'
import { cx, playerColor, vibrate } from '../lib/ui'
import { RANDOM_CATEGORY_ID, type GameMode, type Settings } from '../types'
import { Button, IconButton } from './Button'
import { CheckIcon, QuestionIcon } from './icons'
import { Screen } from './Screen'
import { Segmented } from './Segmented'
import { Stepper } from './Stepper'

const modeOptions: ReadonlyArray<{ value: GameMode; title: string; caption: string; ariaLabel: string }> = [
  { value: 'single', title: 'Ein Handy', caption: 'wird herumgereicht', ariaLabel: 'Ein Handy' },
  { value: 'multi', title: 'Mehrere Handys', caption: 'jeder am eigenen', ariaLabel: 'Mehrere Handys' },
]

const hintOptions = Array.from({ length: MAX_HINTS - MIN_HINTS + 1 }, (_, index) => {
  const count = MIN_HINTS + index
  const caption = count === 1 ? 'Hinweis' : 'Hinweise'
  return { value: count, title: String(count), caption, ariaLabel: `${count} ${caption}` }
})

interface SetupScreenProps {
  settings: Settings
  onChange: (settings: Settings) => void
  /** Ein Handy: Runde starten · Mehrere Handys: Spiel erstellen */
  onStart: () => void
  /** Mehrere Handys: einem bestehenden Spiel beitreten */
  onJoin: () => void
  onOpenHelp: () => void
}

export function SetupScreen({ settings, onChange, onStart, onJoin, onOpenHelp }: SetupScreenProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])
  const impostorLimit = maxImpostors(settings.playerCount)
  const multi = settings.mode === 'multi'

  function setPlayerCount(playerCount: number) {
    const names = [...settings.names]
    while (names.length < playerCount) names.push('')
    onChange({
      ...settings,
      playerCount,
      names,
      impostorCount: Math.min(settings.impostorCount, maxImpostors(playerCount)),
    })
  }

  function setName(index: number, name: string) {
    const names = [...settings.names]
    names[index] = name
    onChange({ ...settings, names })
  }

  return (
    <Screen className="pb-36!">
      <header className="flex items-start justify-between gap-4 pt-3">
        <div>
          <h1 className="display text-6xl font-extrabold">Impostor</h1>
          <p className="mt-2 max-w-[17rem] text-[1.0625rem] leading-snug text-white/80">
            Ein geheimer Begriff – und mindestens einer blufft.
          </p>
        </div>
        <IconButton aria-label="Spielregeln anzeigen" onClick={onOpenHelp}>
          <QuestionIcon className="size-5" />
        </IconButton>
      </header>

      <section aria-label="Spielmodus" className="mt-7">
        <Segmented
          id="mode"
          ariaLabel="Spielmodus"
          value={settings.mode}
          options={modeOptions}
          onChange={(mode) => onChange({ ...settings, mode })}
        />
        <AnimatePresence initial={false}>
          {multi && (
            <motion.div
              key="multi-intro"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
              className="overflow-hidden"
            >
              <div className="pt-3">
                <div className="rounded-panel bg-white/12 p-4 ring-1 ring-inset ring-white/20">
                  <p className="text-[1.0625rem] leading-snug text-white/90">
                    Du stellst hier alles ein und erstellst das Spiel. Die anderen treten mit Code oder
                    QR-Code bei und sehen nur ihre eigene Karte.
                  </p>
                  <Button variant="light" className="mt-3 min-h-13! text-lg!" onClick={onJoin}>
                    Spiel beitreten
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <section aria-label="Anzahl" className="mt-6 rounded-panel bg-white p-2 text-ink shadow-card">
        <div className="flex items-center justify-between gap-3 py-2 pr-2 pl-4">
          <div>
            <h2 className="text-lg font-semibold">Spieler</h2>
            <p className="text-sm text-ink/55">
              {MIN_PLAYERS} bis {MAX_PLAYERS}
            </p>
          </div>
          <Stepper
            label="Spieler"
            value={settings.playerCount}
            min={MIN_PLAYERS}
            max={MAX_PLAYERS}
            onChange={setPlayerCount}
          />
        </div>
        <div className="mx-4 h-px bg-ink/8" />
        <div className="flex items-center justify-between gap-3 py-2 pr-2 pl-4">
          <div>
            <h2 className="text-lg font-semibold">Impostor</h2>
            <p className="text-sm text-ink/55">
              {impostorLimit === 1 ? 'Höchstens einer' : `Höchstens ${impostorLimit}`}
            </p>
          </div>
          <Stepper
            label="Impostor"
            value={settings.impostorCount}
            min={1}
            max={impostorLimit}
            onChange={(impostorCount) => onChange({ ...settings, impostorCount })}
          />
        </div>
      </section>

      <section aria-labelledby="names-heading" className="mt-8">
        <h2 id="names-heading" className="display text-2xl font-bold">
          Wer spielt mit?
        </h2>
        {multi && (
          <p className="mt-1 text-[0.9375rem] leading-snug text-white/75">
            Der erste Name ist deiner – du bist der Host.
          </p>
        )}
        <ul className="mt-3 grid grid-cols-2 gap-2.5">
          {Array.from({ length: settings.playerCount }, (_, index) => (
            <motion.li
              key={index}
              layout="position"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              className="relative"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 grid size-7 -translate-y-1/2 place-items-center rounded-full text-sm font-bold text-ink"
                style={{ backgroundColor: playerColor(index) }}
              >
                {index + 1}
              </span>
              <input
                ref={(element) => {
                  inputRefs.current[index] = element
                }}
                type="text"
                inputMode="text"
                autoComplete="off"
                autoCapitalize="words"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint={index === settings.playerCount - 1 ? 'done' : 'next'}
                maxLength={MAX_NAME_LENGTH}
                aria-label={`Name von Spieler ${index + 1}`}
                placeholder={multi && index === 0 ? 'Dein Name' : defaultName(index)}
                value={settings.names[index] ?? ''}
                onChange={(event) => setName(index, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return
                  const next = inputRefs.current[index + 1]
                  if (next && index + 1 < settings.playerCount) next.focus()
                  else event.currentTarget.blur()
                }}
                className="h-13 w-full rounded-control bg-white pr-3 pl-11 text-[1.0625rem] font-medium text-ink shadow-soft placeholder:font-normal placeholder:text-ink/35 focus:outline-sun"
              />
            </motion.li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="category-heading" className="mt-8">
        <h2 id="category-heading" className="display text-2xl font-bold">
          Worum geht's?
        </h2>
        <div role="radiogroup" aria-labelledby="category-heading" className="mt-3 grid grid-cols-2 gap-2.5">
          <CategoryTile
            selected={settings.categoryId === RANDOM_CATEGORY_ID}
            emoji="🎲"
            name="Zufall"
            detail="Bunt gemischt"
            background="linear-gradient(135deg, rgb(255 255 255 / 0.22), rgb(255 255 255 / 0.1))"
            className="ring-1 ring-inset ring-white/30"
            onSelect={() => onChange({ ...settings, categoryId: RANDOM_CATEGORY_ID })}
          />
          {categories.map((category) => (
            <CategoryTile
              key={category.id}
              selected={settings.categoryId === category.id}
              emoji={category.emoji}
              name={category.name}
              detail={`${category.words.length} Begriffe`}
              background={`linear-gradient(135deg, ${category.colors[0]}, ${category.colors[1]})`}
              onSelect={() => onChange({ ...settings, categoryId: category.id })}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="hints-heading" className="mt-8">
        <h2 id="hints-heading" className="display text-2xl font-bold">
          Wie viele Hinweise?
        </h2>
        <p className="mt-1 text-[0.9375rem] leading-snug text-white/75">
          So viele Hinweiswörter sehen die Impostor statt des Begriffs.
        </p>
        <Segmented
          id="hints"
          labelledBy="hints-heading"
          className="mt-3"
          numeric
          value={settings.hintCount}
          options={hintOptions}
          onChange={(hintCount) => onChange({ ...settings, hintCount })}
        />
      </section>

      <section aria-labelledby="timer-heading" className="mt-8">
        <div className="rounded-panel bg-white p-4 text-ink shadow-card">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 id="timer-heading" className="display text-2xl font-bold">
                Timer
              </h2>
              <p className="mt-0.5 text-[0.9375rem] leading-snug text-ink/60">
                {settings.timerEnabled
                  ? 'Läuft die Zeit ab, wird abgestimmt.'
                  : 'Ohne Zeitlimit – ihr löst auf, wann ihr wollt.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.timerEnabled}
              aria-labelledby="timer-heading"
              onClick={() => {
                vibrate(8)
                onChange({ ...settings, timerEnabled: !settings.timerEnabled })
              }}
              className={cx(
                'relative h-9 w-16 shrink-0 rounded-full transition-colors duration-200',
                settings.timerEnabled ? 'bg-royal' : 'bg-ink/15',
              )}
            >
              <motion.span
                aria-hidden="true"
                className="absolute top-1 left-1 size-7 rounded-full bg-white shadow-soft"
                animate={{ x: settings.timerEnabled ? 28 : 0 }}
                transition={{ type: 'spring', stiffness: 520, damping: 34 }}
              />
              <span className="sr-only">{settings.timerEnabled ? 'An' : 'Aus'}</span>
            </button>
          </div>

          <AnimatePresence initial={false}>
            {settings.timerEnabled && (
              <motion.div
                key="timer-minutes"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
                className="overflow-hidden"
              >
                <div className="pt-4">
                  <label htmlFor="timer-minutes" className="flex items-baseline gap-2">
                    <span className="display text-5xl leading-none font-extrabold tabular-nums" data-testid="timer-minutes">
                      {settings.timerMinutes}
                    </span>
                    <span className="text-lg font-medium text-ink/70">
                      {settings.timerMinutes === 1 ? 'Minute' : 'Minuten'} pro Runde
                    </span>
                  </label>
                  <input
                    id="timer-minutes"
                    type="range"
                    min={MIN_TIMER_MINUTES}
                    max={MAX_TIMER_MINUTES}
                    step={1}
                    value={settings.timerMinutes}
                    onChange={(event) => onChange({ ...settings, timerMinutes: Number(event.target.value) })}
                    className="range mt-3 w-full"
                    style={{
                      ['--range-fill' as string]: `${((settings.timerMinutes - MIN_TIMER_MINUTES) / (MAX_TIMER_MINUTES - MIN_TIMER_MINUTES)) * 100}%`,
                    }}
                  />
                  <div className="mt-1 flex justify-between text-sm text-ink/50" aria-hidden="true">
                    <span>{MIN_TIMER_MINUTES} Min.</span>
                    <span>{MAX_TIMER_MINUTES} Min.</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 bg-linear-to-t from-[#1329a6] from-55% to-transparent pt-10">
        <div className="pointer-events-auto mx-auto w-full max-w-md px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <Button onClick={onStart}>{multi ? 'Spiel erstellen' : "Los geht's"}</Button>
        </div>
      </div>
    </Screen>
  )
}

interface CategoryTileProps {
  selected: boolean
  emoji: string
  name: string
  detail: string
  background: string
  className?: string
  onSelect: () => void
}

function CategoryTile({ selected, emoji, name, detail, background, className, onSelect }: CategoryTileProps) {
  return (
    <motion.button
      type="button"
      role="radio"
      aria-checked={selected}
      whileTap={{ scale: 0.95 }}
      animate={{ scale: selected ? 1 : 0.97 }}
      transition={{ type: 'spring', stiffness: 480, damping: 28 }}
      onClick={onSelect}
      style={{ backgroundImage: background }}
      className={cx(
        'relative flex min-h-30 flex-col items-start justify-between gap-3 rounded-panel p-3.5 text-left text-white shadow-soft',
        selected && 'outline-4 outline-offset-2 outline-white',
        className,
      )}
    >
      <span className="text-3xl leading-none" aria-hidden="true">
        {emoji}
      </span>
      <span>
        <span className="display block text-xl leading-tight font-bold">{name}</span>
        <span className="mt-0.5 block text-[0.8125rem] text-white/80">{detail}</span>
      </span>
      {selected && (
        <motion.span
          aria-hidden="true"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 520, damping: 22 }}
          className="absolute top-3 right-3 grid size-7 place-items-center rounded-full bg-white text-ink"
        >
          <CheckIcon className="size-4" />
        </motion.span>
      )}
    </motion.button>
  )
}
