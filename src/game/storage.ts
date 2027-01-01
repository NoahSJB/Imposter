import type { Category, Settings, UsedWords } from '../types'
import { normalizeSettings } from './logic'
import { validateSession, type MultiSession } from './multiplayer'

const SETTINGS_KEY = 'impostor:einstellungen:v1'
const USED_WORDS_KEY = 'impostor:gespielte-begriffe:v1'
const MULTI_SESSION_KEY = 'impostor:mehrere-handys:v1'

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    // Privater Modus, gesperrter Speicher oder kaputte Daten: einfach mit Standardwerten weiter.
    return null
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Speichern ist ein Komfort, kein Muss – das Spiel läuft auch ohne.
  }
}

export function loadSettings(categoryIds: readonly string[]): Settings {
  return normalizeSettings(read(SETTINGS_KEY) as Partial<Settings> | null, categoryIds)
}

export function saveSettings(settings: Settings): void {
  write(SETTINGS_KEY, settings)
}

export function loadUsedWords(): UsedWords {
  const data = read(USED_WORDS_KEY)
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {}

  const result: UsedWords = {}
  for (const [categoryId, words] of Object.entries(data)) {
    if (Array.isArray(words)) {
      result[categoryId] = words.filter((word): word is string => typeof word === 'string')
    }
  }
  return result
}

export function saveUsedWords(usedWords: UsedWords): void {
  write(USED_WORDS_KEY, usedWords)
}

/** Laufende Mehr-Handy-Partie – damit ein versehentliches Neuladen niemanden aus dem Spiel wirft. */
export function loadMultiSession(categories: readonly Category[]): MultiSession | null {
  return validateSession(read(MULTI_SESSION_KEY), categories)
}

export function saveMultiSession(session: MultiSession | null): void {
  if (session) {
    write(MULTI_SESSION_KEY, session)
    return
  }
  try {
    localStorage.removeItem(MULTI_SESSION_KEY)
  } catch {
    // siehe write()
  }
}
