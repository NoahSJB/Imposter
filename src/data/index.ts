import type { Category } from '../types'

/**
 * Alle JSON-Dateien im Ordner „categories“ werden automatisch geladen.
 * Eine neue Kategorie braucht also nur eine neue Datei – kein weiterer Code.
 */
const modules = import.meta.glob<Category>('./categories/*.json', {
  eager: true,
  import: 'default',
})

export const categories: Category[] = Object.values(modules).sort(
  (a, b) => a.order - b.order || a.name.localeCompare(b.name, 'de'),
)

export const totalWordCount = categories.reduce((sum, c) => sum + c.words.length, 0)

export function findCategory(id: string): Category | undefined {
  return categories.find((c) => c.id === id)
}
