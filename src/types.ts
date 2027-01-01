/** Ein Begriff mit den zwei Hinweiswörtern, die nur die Impostor sehen. */
export interface WordEntry {
  word: string
  hints: [string, string]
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
  words: WordEntry[]
}

/** Kategorie-ID für „jede Runde eine zufällige Kategorie“ */
export const RANDOM_CATEGORY_ID = 'zufall'

export interface Settings {
  playerCount: number
  impostorCount: number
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
  hints: [string, string]
  /** id des Spielers, der die Runde eröffnet */
  starterId: number
}

/** Bereits gespielte Begriffe je Kategorie-ID */
export type UsedWords = Record<string, string[]>
