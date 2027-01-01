/**
 * Signalton für den abgelaufenen Timer. Browser erlauben Ton nur nach einer Nutzeraktion –
 * deshalb wird der Audio-Kontext schon beim Tipp auf „Spiel starten“ vorbereitet.
 * Ton ist ein Extra: Ist das Handy stumm oder blockt der Browser, bleibt es bei Anzeige und Vibration.
 */
let context: AudioContext | null = null

export function primeAudio(): void {
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume()
  } catch {
    context = null
  }
}

/** Drei kurze, ansteigende Töne. */
export function playTimerSound(): void {
  if (!context || context.state !== 'running') return
  try {
    const start = context.currentTime + 0.02
    for (const [index, frequency] of [660, 880, 1175].entries()) {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const at = start + index * 0.22
      oscillator.type = 'triangle'
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.exponentialRampToValueAtTime(0.35, at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.2)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(at)
      oscillator.stop(at + 0.21)
    }
  } catch {
    // siehe oben
  }
}
