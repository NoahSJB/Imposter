import { useMemo } from 'react'
import { encode } from 'uqr'
import { cx } from '../lib/ui'

interface QrCodeProps {
  /** Der Text bzw. Link, den der Code enthält */
  value: string
  /** Beschreibung für Screenreader */
  label: string
  className?: string
}

/** QR-Code als scharfes SVG. Wird komplett auf dem Gerät erzeugt – es geht nichts ins Netz. */
export function QrCode({ value, label, className }: QrCodeProps) {
  const { size, path } = useMemo(() => {
    const { size, data } = encode(value, { ecc: 'M', border: 0 })
    let path = ''
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (data[y][x]) path += `M${x} ${y}h1v1h-1z`
      }
    }
    return { size, path }
  }, [value])

  // Vier Module Rand: die „Ruhezone“, die Scanner zum Erkennen brauchen.
  const quiet = 4

  return (
    <svg
      role="img"
      aria-label={label}
      data-testid="qr-code"
      data-value={value}
      viewBox={`${-quiet} ${-quiet} ${size + quiet * 2} ${size + quiet * 2}`}
      shapeRendering="crispEdges"
      className={cx('aspect-square w-full rounded-2xl bg-white', className)}
    >
      <path d={path} fill="#000" />
    </svg>
  )
}
