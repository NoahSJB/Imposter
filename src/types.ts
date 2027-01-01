/**
 * Ein Begriff mit drei Hinweiswörtern. Wie viele davon die Impostor sehen,
 * legt die Einstellung „Hinweise“ fest (1 bis 3).
 */
export interface WordEntry {
  word: string
  hints: [string, string, string]
}

/** Aufbau einer Kategorie-Datei in src/data/categories/*.json */
export interface Category {
  id: string
  name: string
  emoji: string
  tagline: string
  /** Position in der Kategorie-Auswahl */
  order: number
  /** Start- und Endfarbe des Verlaufs */
  colors: [string, string]
  /**
   * true für Kategorien aus Eigennamen und Titeln (Filme, Figuren, Marken).
   * Nur dort dürfen Begriffe aus mehr als zwei Wörtern bestehen.
   */
  properNames?: boolean
  words: WordEntry[]
}

/** Kategorie-ID für „jede Runde eine zufällige Kategorie“ */
export const RANDOM_CATEGORY_ID = 'zufall'

/** „single“: ein Handy wird herumgereicht · „multi“: jeder spielt am eigenen Handy */
export type GameMode = 'single' | 'multi'

export interface Settings {
  mode: GameMode
  playerCount: number
  impostorCount: number
  /** Wie viele Hinweiswörter die Impostor sehen (1 bis 3) */
  hintCount: number
  /** Läuft während der Runde ein Countdown? */
  timerEnabled: boolean
  /** Dauer des Countdowns in Minuten */
  timerMinutes: number
  /** Eingetragene Namen; leere Einträge werden zu „Spieler 1“, „Spieler 2“ … */
  names: string[]
  categoryId: string
}

export interface Player {
  id: number
  name: string
  isImpostor: boolean
}

export interface Round {
  players: Player[]
  category: Pick<Category, 'id' | 'name' | 'emoji' | 'colors'>
  word: string
  /** Die Hinweise dieser Runde – so viele, wie eingestellt sind */
  hints: string[]
  /** id des Spielers, der die Runde eröffnet */
  starterId: number
  /** Reihenfolge (Spieler-ids), in der das Handy im Ein-Handy-Modus herumgereicht wird */
  order: number[]
}

/** Bereits gespielte Begriffe je Kategorie-ID */
export type UsedWords = Record<string, string[]>
