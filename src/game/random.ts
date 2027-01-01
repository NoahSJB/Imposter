/** Liefert eine Zufallszahl im Bereich [0, 1). */
export type Rng = () => number

/** Zufall aus der Web-Crypto-API – gleichmäßiger als Math.random(). */
export const cryptoRng: Rng = () => {
  const buffer = new Uint32Array(1)
  crypto.getRandomValues(buffer)
  return buffer[0] / 2 ** 32
}

export function randomInt(maxExclusive: number, rng: Rng = cryptoRng): number {
  return Math.floor(rng() * maxExclusive)
}

export function pick<T>(items: readonly T[], rng: Rng = cryptoRng): T {
  return items[randomInt(items.length, rng)]
}

/** Fisher-Yates-Mischen; das Original bleibt unverändert. */
export function shuffle<T>(items: readonly T[], rng: Rng = cryptoRng): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, rng)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
