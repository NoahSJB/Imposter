import { motion } from 'framer-motion'
import { cx, vibrate } from '../lib/ui'

interface Option<T> {
  value: T
  title: string
  /** Kleine Zeile unter dem Titel */
  caption?: string
  /** Vorgelesener Name, falls Titel und Unterzeile zusammen missverständlich wären */
  ariaLabel?: string
}

interface SegmentedProps<T extends string | number> {
  /** Eindeutig pro Auswahl – hält die gleitende Markierung auseinander */
  id: string
  labelledBy?: string
  ariaLabel?: string
  value: T
  options: ReadonlyArray<Option<T>>
  onChange: (value: T) => void
  /** Große Ziffern (z. B. 1 · 2 · 3) statt Textbeschriftung */
  numeric?: boolean
  className?: string
}

/** Auswahl im Stil eines iOS-Segmentschalters: Die Markierung gleitet zur gewählten Option. */
export function Segmented<T extends string | number>({
  id,
  labelledBy,
  ariaLabel,
  value,
  options,
  onChange,
  numeric = false,
  className,
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-label={ariaLabel}
      className={cx('grid gap-1 rounded-panel bg-white p-1.5 shadow-card', className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.ariaLabel}
            onClick={() => {
              if (selected) return
              vibrate(8)
              onChange(option.value)
            }}
            className={cx(
              'relative flex min-h-16 flex-col items-center justify-center rounded-[1.1rem] px-2 py-2 text-center transition-colors duration-200',
              selected ? 'text-white' : 'text-ink/70',
            )}
          >
            {selected && (
              <motion.span
                layoutId={`segmented-${id}`}
                aria-hidden="true"
                className="absolute inset-0 rounded-[1.1rem] bg-royal shadow-soft"
                transition={{ type: 'spring', stiffness: 520, damping: 38 }}
              />
            )}
            <span
              className={cx(
                'display relative leading-none font-extrabold',
                numeric ? 'text-3xl' : 'text-[1.1875rem] leading-tight',
              )}
            >
              {option.title}
            </span>
            {option.caption && (
              <span className="relative mt-0.5 text-[0.8125rem] leading-tight font-medium">{option.caption}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
