import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { vibrate } from '../lib/ui'
import { MinusIcon, PlusIcon } from './icons'

interface StepperProps {
  /** Wofür der Zähler steht, z. B. „Spieler“ – wird vorgelesen. */
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}

const buttonClass =
  'grid size-12 place-items-center rounded-full bg-mist text-royal transition-colors active:bg-royal active:text-white disabled:bg-mist/60 disabled:text-ink/20'

export function Stepper({ label, value, min, max, onChange }: StepperProps) {
  const [direction, setDirection] = useState(1)

  function step(delta: number) {
    const next = Math.min(max, Math.max(min, value + delta))
    if (next === value) return
    setDirection(delta)
    vibrate(8)
    onChange(next)
  }

  return (
    <div role="group" aria-label={label} className="flex items-center gap-1.5">
      <button
        type="button"
        className={buttonClass}
        aria-label={`${label}: einer weniger`}
        disabled={value <= min}
        onClick={() => step(-1)}
      >
        <MinusIcon className="size-5" />
      </button>

      <output
        aria-live="polite"
        aria-label={`${value} ${label}`}
        className="display relative grid h-12 w-12 place-items-center overflow-hidden text-4xl font-extrabold text-ink tabular-nums"
      >
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.span
            key={value}
            custom={direction}
            variants={{
              enter: (dir: number) => ({ y: dir * 22, opacity: 0 }),
              center: { y: 0, opacity: 1 },
              exit: (dir: number) => ({ y: dir * -22, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </output>

      <button
        type="button"
        className={buttonClass}
        aria-label={`${label}: einer mehr`}
        disabled={value >= max}
        onClick={() => step(1)}
      >
        <PlusIcon className="size-5" />
      </button>
    </div>
  )
}
