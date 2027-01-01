/** Fügt Klassennamen zusammen und lässt leere Werte weg. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

const PLAYER_COLORS = [
  '#ff5470',
  '#ffc83d',
  '#21d4a8',
  '#8b5cf6',
  '#ff8a3d',
  '#38bdf8',
  '#f472b6',
  '#a3e635',
]

/** Jeder Spieler bekommt eine feste Akzentfarbe – hilft beim Wiedererkennen der eigenen Karte. */
export function playerColor(index: number): string {
  return PLAYER_COLORS[index % PLAYER_COLORS.length]
}

export function initial(name: string): string {
  return (Array.from(name.trim())[0] ?? '?').toLocaleUpperCase('de')
}

/** „Anna“, „Anna und Ben“, „Anna, Ben und Cem“ */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`
}

/** Schriftgröße passend zur Länge: kurze Begriffe groß, ganze Sätze kleiner. */
export function wordSizeClass(text: string): string {
  const length = text.length
  if (length <= 8) return 'text-6xl'
  if (length <= 14) return 'text-5xl'
  if (length <= 24) return 'text-4xl'
  if (length <= 36) return 'text-3xl'
  return 'text-2xl'
}

export function nameSizeClass(name: string): string {
  const length = name.length
  if (length <= 6) return 'text-7xl'
  if (length <= 10) return 'text-6xl'
  if (length <= 13) return 'text-5xl'
  return 'text-4xl'
}

export function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // Vibration ist nur ein nettes Extra (und auf iOS ohnehin nicht verfügbar).
  }
}
