import { useLayoutEffect, useRef, type HTMLAttributes } from 'react'
import { cx } from '../lib/ui'

interface FitTextProps extends HTMLAttributes<HTMLElement> {
  as?: 'p' | 'h1' | 'h2'
  children: string
  /** Kleiner als das wird die Schrift nie (in Pixeln). */
  minSize?: number
}

/**
 * Text, der garantiert in seine Box passt: Die Startgröße kommt aus der CSS-Klasse.
 * Ist ein einzelnes Wort breiter als die Karte („Aufklärungsunterricht“), wird die
 * Schrift so lange verkleinert, bis nichts mehr übersteht – statt mitten im Wort zu trennen.
 */
export function FitText({ as = 'p', children, className, minSize = 20, ...props }: FitTextProps) {
  const ref = useRef<HTMLParagraphElement>(null)
  // Für die Typprüfung reicht ein Tag; zur Laufzeit wird das gewünschte Element erzeugt.
  const Tag = as as 'p'

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return

    const fit = () => {
      element.style.fontSize = ''
      let size = Number.parseFloat(getComputedStyle(element).fontSize)
      while (size > minSize && element.scrollWidth > element.clientWidth + 1) {
        size -= 2
        element.style.fontSize = `${size}px`
      }
    }

    fit()
    // Nach dem Laden der Schrift und bei Größenänderungen (Drehen, Tastatur) neu messen.
    void document.fonts?.ready.then(fit)
    const observer = new ResizeObserver(fit)
    if (element.parentElement) observer.observe(element.parentElement)
    return () => observer.disconnect()
  }, [children, minSize])

  return (
    <Tag ref={ref} className={cx('fit-text w-full min-w-0', className)} {...props}>
      {children}
    </Tag>
  )
}
