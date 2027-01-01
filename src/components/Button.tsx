import { motion, type HTMLMotionProps } from 'framer-motion'
import { cx } from '../lib/ui'

type Variant = 'primary' | 'danger' | 'light' | 'ghost'

const variants: Record<Variant, string> = {
  primary: 'bg-sun text-ink shadow-cta',
  danger: 'bg-coral text-white shadow-soft',
  light: 'bg-white text-ink shadow-soft',
  ghost: 'bg-white/12 text-white ring-1 ring-inset ring-white/25',
}

interface ButtonProps extends HTMLMotionProps<'button'> {
  variant?: Variant
}

/** Große Schaltfläche für die Daumenzone am unteren Bildschirmrand. */
export function Button({ variant = 'primary', className, type = 'button', ...props }: ButtonProps) {
  return (
    <motion.button
      type={type}
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      className={cx(
        'display flex min-h-15 w-full items-center justify-center gap-2 rounded-[1.25rem] px-6 text-xl font-bold',
        'disabled:opacity-50',
        variants[variant],
        className,
      )}
      {...props}
    />
  )
}

/** Runde Symbol-Schaltfläche, z. B. zum Schließen oder für die Spielregeln. */
export function IconButton({ className, type = 'button', ...props }: HTMLMotionProps<'button'>) {
  return (
    <motion.button
      type={type}
      whileTap={{ scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      className={cx(
        'grid size-11 shrink-0 place-items-center rounded-full bg-white/14 text-white ring-1 ring-inset ring-white/20',
        className,
      )}
      {...props}
    />
  )
}
