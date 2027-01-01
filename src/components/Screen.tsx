import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { cx } from '../lib/ui'

interface ScreenProps {
  children: ReactNode
  className?: string
}

/**
 * Rahmen für jede Ansicht: schmale Spalte, Abstand zu Notch und Home-Balken,
 * und ein kurzer Übergang wie beim Seitenwechsel in einer iOS-App.
 */
export function Screen({ children, className }: ScreenProps) {
  return (
    <motion.main
      className={cx(
        'mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-x-clip px-5',
        'pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]',
        className,
      )}
      initial={{ opacity: 0, x: 28 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -28 }}
      transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
    >
      {children}
    </motion.main>
  )
}
