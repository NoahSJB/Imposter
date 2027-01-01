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

/**
 * Jeder Begriff muss EIN Begriff sein: ein einzelnes Wort (auch mit Bindestrich) oder ein
 * fester Ausdruck aus höchstens zwei Wörtern wie „Flotter Dreier“ oder „Blind Date“.
 * Beschreibungen und Sätze („Dusche zu zweit“) erkennt man an Füllwörtern wie diesen:
 */
const FILLER_WORDS = new Set(
  `der die das den dem des ein eine einen einer im in am an auf aus zu zum zur mit ohne für von vom
   und oder bei nach vor über unter ist sind war du dir dich ich mich mir er sie es wir ihr nur nie
   kein keine nicht nein sein haben machen with of the and for`.split(/\s+/),
)
const MAX_WORDS = 2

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

    it('besteht nur aus einzelnen Begriffen, nicht aus Beschreibungen oder Sätzen', () => {
      // Eigennamen und Titel („Der Herr der Ringe“, „Louis Vuitton“) sind ein Name und dürfen länger sein.
      if (category.properNames) return

      for (const entry of category.words) {
        const words = entry.word.split(/\s+/)
        expect(words.length, `„${entry.word}“ hat mehr als ${MAX_WORDS} Wörter`).toBeLessThanOrEqual(MAX_WORDS)
        expect(entry.word, `„${entry.word}“ enthält Satzzeichen`).not.toMatch(/, |[;:„“"]/)
        if (words.length > 1) {
          const fillers = words.filter((word) => FILLER_WORDS.has(normalize(word)))
          expect(fillers, `„${entry.word}“ ist eine Beschreibung, kein einzelner Begriff`).toEqual([])
        }
      }
    })

    it('gibt jedem Begriff genau drei verschiedene, nicht leere Hinweise', () => {
      for (const entry of category.words) {
        expect(entry.word.trim(), 'Begriff darf nicht leer sein').not.toBe('')
        expect(entry.word, `„${entry.word}“ hat Leerzeichen am Rand`).toBe(entry.word.trim())
        expect(entry.hints, `„${entry.word}“ braucht drei Hinweise`).toHaveLength(3)
        for (const hint of entry.hints) {
          expect(typeof hint).toBe('string')
          expect(hint.trim(), `Hinweis zu „${entry.word}“ ist leer`).not.toBe('')
          expect(hint, `Hinweis „${hint}“ hat Leerzeichen am Rand`).toBe(hint.trim())
        }
        expect(new Set(entry.hints.map(normalize)).size, `Hinweise zu „${entry.word}“ wiederholen sich`).toBe(3)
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
