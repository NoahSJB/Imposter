import { AnimatePresence, motion, useDragControls } from 'framer-motion'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

/**
 * Von unten einfahrendes Blatt im iOS-Stil – für Rückfragen und die Spielregeln.
 * Schließt per Escape, Tipp auf den Hintergrund oder Herunterziehen.
 */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const dragControls = useDragControls()

  useEffect(() => {
    if (!open) return

    const root = document.getElementById('root')
    const previouslyFocused = document.activeElement as HTMLElement | null
    root?.setAttribute('inert', '')
    panelRef.current?.focus()

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)

    return () => {
      root?.removeAttribute('inert')
      document.removeEventListener('keydown', onKeyDown)
      previouslyFocused?.focus?.()
    }
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <motion.div
            className="absolute inset-0 bg-night/70 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className="relative max-h-[88dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-card bg-white px-6 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-ink shadow-card outline-none"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 600) onClose()
            }}
          >
            {/* Nur der Griff zieht das Blatt – so bleibt der Inhalt normal scrollbar. */}
            <div
              className="-mt-3 flex h-9 touch-none items-center justify-center"
              aria-hidden="true"
              onPointerDown={(event) => dragControls.start(event)}
            >
              <div className="h-1.5 w-11 rounded-full bg-ink/15" />
            </div>
            <h2 id={titleId} className="display text-3xl font-extrabold">
              {title}
            </h2>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
