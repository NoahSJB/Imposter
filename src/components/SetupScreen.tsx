import { motion } from 'framer-motion'
import { useRef } from 'react'
import { categories } from '../data'
import {
  defaultName,
  MAX_HINTS,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  maxImpostors,
  MIN_HINTS,
  MIN_PLAYERS,
} from '../game/logic'
import { cx, playerColor, vibrate } from '../lib/ui'
import { RANDOM_CATEGORY_ID, type Settings } from '../types'
import { Button, IconButton } from './Button'
import { CheckIcon, QuestionIcon } from './icons'
import { Screen } from './Screen'
import { Stepper } from './Stepper'

const hintOptions = Array.from({ length: MAX_HINTS - MIN_HINTS + 1 }, (_, index) => MIN_HINTS + index)

interface SetupScreenProps {
  settings: Settings
  onChange: (settings: Settings) => void
  onStart: () => void
  onOpenHelp: () => void
}

export function SetupScreen({ settings, onChange, onStart, onOpenHelp }: SetupScreenProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])
  const impostorLimit = maxImpostors(settings.playerCount)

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
            Ein Handy, ein geheimer Begriff – und mindestens einer blufft.
          </p>
        </div>
        <IconButton aria-label="Spielregeln anzeigen" onClick={onOpenHelp}>
          <QuestionIcon className="size-5" />
        </IconButton>
      </header>

      <section aria-label="Anzahl" className="mt-7 rounded-panel bg-white p-2 text-ink shadow-card">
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
                placeholder={defaultName(index)}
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
        <div
          role="radiogroup"
          aria-labelledby="hints-heading"
          className="mt-3 grid grid-cols-3 gap-1 rounded-panel bg-white p-1.5 shadow-card"
        >
          {hintOptions.map((count) => {
            const selected = settings.hintCount === count
            return (
              <button
                key={count}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={count === 1 ? '1 Hinweis' : `${count} Hinweise`}
                onClick={() => {
                  if (selected) return
                  vibrate(8)
                  onChange({ ...settings, hintCount: count })
                }}
                className={cx(
                  'relative flex h-16 flex-col items-center justify-center rounded-[1.1rem] transition-colors duration-200',
                  selected ? 'text-white' : 'text-ink/70',
                )}
              >
                {selected && (
                  <motion.span
                    layoutId="hint-count-marker"
                    aria-hidden="true"
                    className="absolute inset-0 rounded-[1.1rem] bg-royal shadow-soft"
                    transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                  />
                )}
                <span aria-hidden="true" className="display relative text-3xl leading-none font-extrabold">
                  {count}
                </span>
                <span aria-hidden="true" className="relative mt-0.5 text-[0.8125rem] font-medium">
                  {count === 1 ? 'Hinweis' : 'Hinweise'}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 bg-linear-to-t from-[#1329a6] from-55% to-transparent pt-10">
        <div className="pointer-events-auto mx-auto w-full max-w-md px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <Button onClick={onStart}>Los geht's</Button>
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
