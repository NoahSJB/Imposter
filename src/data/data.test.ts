import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { Category } from '../types'

/**
 * Prüft die Begriffs-Dateien direkt von der Festplatte. Wer eine Kategorie ergänzt oder
 * Begriffe hinzufügt, bekommt hier sofort Rückmeldung, falls etwas nicht stimmt.
 */
const directory = join(dirname(fileURLToPath(import.meta.url)), 'categories')
const files = readdirSync(directory).filter((file) => file.endsWith('.json'))
const categories = files.map((file) => ({
  file,
  category: JSON.parse(readFileSync(join(directory, file), 'utf8')) as Category,
}))

const EXPECTED_CATEGORIES = [
  'Trends',
  'Spicy',
  'Filme & Serien',
  'Superhelden',
  'Marken',
  'Jugendwörter',
  'Boomerwörter',
  'Gen Z',
  'Dating Red Flags',
]

const normalize = (text: string) => text.trim().toLocaleLowerCase('de')

describe('Kategorien', () => {
  it('enthalten alle neun geforderten Kategorien in der richtigen Reihenfolge', () => {
    const names = [...categories].sort((a, b) => a.category.order - b.category.order).map((c) => c.category.name)
    expect(names).toEqual(EXPECTED_CATEGORIES)
  })

  it('haben eindeutige IDs, die zum Dateinamen passen', () => {
    const ids = categories.map((c) => c.category.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const { file, category } of categories) {
      expect(`${category.id}.json`).toBe(file)
    }
  })

  describe.each(categories)('$category.name ($file)', ({ category }) => {
    it('hat vollständige Stammdaten', () => {
      expect(category.name.trim()).not.toBe('')
      expect(category.emoji.trim()).not.toBe('')
      expect(category.tagline.trim()).not.toBe('')
      expect(Number.isInteger(category.order)).toBe(true)
      expect(category.colors).toHaveLength(2)
      for (const color of category.colors) expect(color).toMatch(/^#[0-9a-f]{6}$/i)
    })

    it('enthält mindestens 100 Begriffe', () => {
      expect(category.words.length).toBeGreaterThanOrEqual(100)
    })

    it('hat keine doppelten Begriffe', () => {
      const words = category.words.map((w) => normalize(w.word))
      const duplicates = words.filter((word, index) => words.indexOf(word) !== index)
      expect(duplicates).toEqual([])
    })

    it('gibt jedem Begriff genau zwei verschiedene, nicht leere Hinweise', () => {
      for (const entry of category.words) {
        expect(entry.word.trim(), 'Begriff darf nicht leer sein').not.toBe('')
        expect(entry.word, `„${entry.word}“ hat Leerzeichen am Rand`).toBe(entry.word.trim())
        expect(entry.hints, `„${entry.word}“ braucht zwei Hinweise`).toHaveLength(2)
        for (const hint of entry.hints) {
          expect(typeof hint).toBe('string')
          expect(hint.trim(), `Hinweis zu „${entry.word}“ ist leer`).not.toBe('')
          expect(hint, `Hinweis „${hint}“ hat Leerzeichen am Rand`).toBe(hint.trim())
        }
        expect(normalize(entry.hints[0]), `Hinweise zu „${entry.word}“ sind identisch`).not.toBe(
          normalize(entry.hints[1]),
        )
      }
    })

    it('verrät den Begriff nicht durch einen Hinweis', () => {
      for (const entry of category.words) {
        const word = normalize(entry.word)
        for (const hint of entry.hints.map(normalize)) {
          if (hint.length <= 3) continue
          expect(word.includes(hint), `Hinweis „${hint}“ steckt im Begriff „${entry.word}“`).toBe(false)
          expect(hint.includes(word), `Begriff „${entry.word}“ steckt im Hinweis „${hint}“`).toBe(false)
        }
      }
    })
  })
})
