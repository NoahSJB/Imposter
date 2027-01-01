import {
  RANDOM_CATEGORY_ID,
  type Category,
  type Player,
  type Round,
  type Settings,
  type UsedWords,
  type WordEntry,
} from '../types'
import { cryptoRng, pick, randomInt, shuffle, type Rng } from './random'

export const MIN_PLAYERS = 3
export const MAX_PLAYERS = 20
export const MAX_NAME_LENGTH = 16
export const MIN_HINTS = 1
export const MAX_HINTS = 3

/** Impostor bleiben immer in der Minderheit: 3–4 Spieler → 1, 5–6 → 2, 7–8 → 3 … */
export function maxImpostors(playerCount: number): number {
  return Math.max(1, Math.floor((playerCount - 1) / 2))
}

export function defaultName(index: number): string {
  return `Spieler ${index + 1}`
}

export const defaultSettings: Settings = {
  playerCount: 4,
  impostorCount: 1,
  hintCount: 2,
  names: ['', '', '', ''],
  categoryId: RANDOM_CATEGORY_ID,
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback
  return Math.min(max, Math.max(min, n))
}

/**
 * Bringt beliebige (z. B. aus dem LocalStorage gelesene) Einstellungen in einen gültigen Zustand.
 * Die Namensliste wird dabei nie gekürzt, damit Namen beim Verkleinern der Runde nicht verloren gehen.
 */
export function normalizeSettings(input: Partial<Settings> | null | undefined, categoryIds: readonly string[]): Settings {
  const playerCount = clamp(input?.playerCount, MIN_PLAYERS, MAX_PLAYERS, defaultSettings.playerCount)
  const impostorCount = clamp(input?.impostorCount, 1, maxImpostors(playerCount), 1)
  const hintCount = clamp(input?.hintCount, MIN_HINTS, MAX_HINTS, defaultSettings.hintCount)

  const rawNames = Array.isArray(input?.names) ? input.names : []
  const names = rawNames
    .slice(0, MAX_PLAYERS)
    .map((name) => (typeof name === 'string' ? name.slice(0, MAX_NAME_LENGTH) : ''))
  while (names.length < playerCount) names.push('')

  const categoryId =
    typeof input?.categoryId === 'string' &&
    (input.categoryId === RANDOM_CATEGORY_ID || categoryIds.includes(input.categoryId))
      ? input.categoryId
      : RANDOM_CATEGORY_ID

  return { playerCount, impostorCount, hintCount, names, categoryId }
}

/**
 * Macht aus den Eingaben eindeutige Anzeigenamen: leere Felder bekommen „Spieler N“,
 * doppelte Namen eine laufende Nummer („Anna“, „Anna 2“).
 */
export function resolveNames(names: readonly string[], playerCount: number): string[] {
  const taken = new Set<string>()
  const result: string[] = []

  for (let i = 0; i < playerCount; i++) {
    const base = (names[i] ?? '').trim().replace(/\s+/g, ' ') || defaultName(i)
    let candidate = base
    let suffix = 2
    while (taken.has(candidate.toLocaleLowerCase('de'))) {
      candidate = `${base} ${suffix++}`
    }
    taken.add(candidate.toLocaleLowerCase('de'))
    result.push(candidate)
  }

  return result
}

/**
 * Wählt einen Begriff, der in dieser Kategorie noch nicht dran war.
 * Sind alle Begriffe gespielt, beginnt die Kategorie von vorn – nur der zuletzt
 * gespielte Begriff bleibt gesperrt, damit er nicht direkt zweimal kommt.
 */
export function pickWord(
  category: Category,
  used: readonly string[],
  rng: Rng = cryptoRng,
): { entry: WordEntry; used: string[] } {
  const known = new Set(category.words.map((w) => w.word))
  let history = used.filter((word) => known.has(word))
  let available = category.words.filter((w) => !history.includes(w.word))

  if (available.length === 0) {
    const last = history[history.length - 1]
    history = category.words.length > 1 && last ? [last] : []
    available = category.words.filter((w) => !history.includes(w.word))
  }

  const entry = pick(available, rng)
  return { entry, used: [...history, entry.word] }
}

export interface CreateRoundInput {
  settings: Settings
  categories: readonly Category[]
  usedWords: UsedWords
  rng?: Rng
}

/** Verteilt Rollen, zieht einen Begriff samt Hinweisen und bestimmt, wer anfängt. */
export function createRound({ settings, categories, usedWords, rng = cryptoRng }: CreateRoundInput): {
  round: Round
  usedWords: UsedWords
} {
  if (categories.length === 0) throw new Error('Es ist keine Kategorie vorhanden.')

  const category =
    categories.find((c) => c.id === settings.categoryId) ?? pick(categories, rng)

  const { entry, used } = pickWord(category, usedWords[category.id] ?? [], rng)

  // Bei weniger als drei Hinweisen entscheidet der Zufall, welche es werden.
  const hintCount = Math.min(MAX_HINTS, Math.max(MIN_HINTS, settings.hintCount))
  const hints = shuffle(entry.hints, rng).slice(0, hintCount)

  const names = resolveNames(settings.names, settings.playerCount)
  const impostorCount = Math.min(settings.impostorCount, maxImpostors(settings.playerCount))
  const impostorIds = new Set(
    shuffle(
      names.map((_, index) => index),
      rng,
    ).slice(0, impostorCount),
  )

  const players: Player[] = names.map((name, id) => ({
    id,
    name,
    isImpostor: impostorIds.has(id),
  }))

  return {
    round: {
      players,
      category: {
        id: category.id,
        name: category.name,
        emoji: category.emoji,
        colors: category.colors,
      },
      word: entry.word,
      hints,
      starterId: randomInt(players.length, rng),
    },
    usedWords: { ...usedWords, [category.id]: used },
  }
}
