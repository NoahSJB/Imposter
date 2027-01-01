import { describe, expect, it } from 'vitest'
import { RANDOM_CATEGORY_ID, type Category, type Settings, type UsedWords } from '../types'
import {
  createRound,
  defaultSettings,
  MAX_HINTS,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  maxImpostors,
  MIN_HINTS,
  MIN_PLAYERS,
  MIN_TIMER_MINUTES,
  MAX_TIMER_MINUTES,
  normalizeSettings,
  pickWord,
  resolveNames,
  shufflePassOrder,
} from './logic'
import { shuffle, type Rng } from './random'

/** Kleiner deterministischer Zufallsgenerator (mulberry32), damit die Tests reproduzierbar sind. */
function seededRng(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeCategory(id: string, size: number): Category {
  return {
    id,
    name: id,
    emoji: '🧪',
    tagline: '',
    order: 1,
    colors: ['#000000', '#ffffff'],
    words: Array.from({ length: size }, (_, i) => ({
      word: `${id}-${i}`,
      hints: [`${id}-${i}-a`, `${id}-${i}-b`, `${id}-${i}-c`],
    })),
  }
}

const testCategories = [makeCategory('alpha', 5), makeCategory('beta', 3)]

function settingsFor(playerCount: number, impostorCount: number, categoryId = 'alpha', hintCount = 2): Settings {
  return {
    mode: 'single',
    playerCount,
    impostorCount,
    hintCount,
    timerEnabled: false,
    timerMinutes: 5,
    names: [],
    categoryId,
  }
}

describe('maxImpostors', () => {
  it('lässt die Impostor immer in der Minderheit', () => {
    for (let players = MIN_PLAYERS; players <= MAX_PLAYERS; players++) {
      const max = maxImpostors(players)
      expect(max).toBeGreaterThanOrEqual(1)
      expect(max * 2).toBeLessThan(players)
    }
  })

  it('liefert die erwarteten Grenzen', () => {
    expect([3, 4, 5, 6, 7, 8, 20].map(maxImpostors)).toEqual([1, 1, 2, 2, 3, 3, 9])
  })
})

describe('normalizeSettings', () => {
  const ids = ['alpha', 'beta']

  it('liefert Standardwerte bei fehlenden oder kaputten Daten', () => {
    expect(normalizeSettings(null, ids)).toEqual(defaultSettings)
    expect(normalizeSettings({ playerCount: Number.NaN, names: 'x' as never }, ids)).toEqual(defaultSettings)
  })

  it('begrenzt Spieler- und Impostor-Anzahl', () => {
    expect(normalizeSettings({ playerCount: 99, impostorCount: 99 }, ids)).toMatchObject({
      playerCount: MAX_PLAYERS,
      impostorCount: maxImpostors(MAX_PLAYERS),
    })
    expect(normalizeSettings({ playerCount: 1, impostorCount: 0 }, ids)).toMatchObject({
      playerCount: MIN_PLAYERS,
      impostorCount: 1,
    })
    expect(normalizeSettings({ playerCount: 4, impostorCount: 2 }, ids).impostorCount).toBe(1)
  })

  it('begrenzt die Zahl der Hinweise auf 1 bis 3', () => {
    expect(normalizeSettings({ hintCount: 0 }, ids).hintCount).toBe(MIN_HINTS)
    expect(normalizeSettings({ hintCount: 7 }, ids).hintCount).toBe(MAX_HINTS)
    expect(normalizeSettings({ hintCount: 3 }, ids).hintCount).toBe(3)
    expect(normalizeSettings({ hintCount: 'viele' as never }, ids).hintCount).toBe(2)
  })

  it('ergänzt die Hinweis-Einstellung bei Daten aus einer älteren Version', () => {
    const legacy = { playerCount: 6, impostorCount: 2, names: ['A', 'B'], categoryId: 'beta' }
    expect(normalizeSettings(legacy, ids)).toMatchObject({ playerCount: 6, impostorCount: 2, hintCount: 2 })
  })

  it('kennt die beiden Spielmodi und fällt sonst auf ein Handy zurück', () => {
    expect(normalizeSettings({ mode: 'multi' }, ids).mode).toBe('multi')
    expect(normalizeSettings({ mode: 'online' as never }, ids).mode).toBe('single')
    expect(normalizeSettings({}, ids).mode).toBe('single')
  })

  it('lässt den Timer standardmäßig aus und begrenzt die Minuten', () => {
    expect(normalizeSettings({}, ids)).toMatchObject({ timerEnabled: false, timerMinutes: 5 })
    expect(normalizeSettings({ timerEnabled: true, timerMinutes: 8 }, ids)).toMatchObject({
      timerEnabled: true,
      timerMinutes: 8,
    })
    expect(normalizeSettings({ timerEnabled: 'ja' as never }, ids).timerEnabled).toBe(false)
    expect(normalizeSettings({ timerMinutes: 0 }, ids).timerMinutes).toBe(MIN_TIMER_MINUTES)
    expect(normalizeSettings({ timerMinutes: 999 }, ids).timerMinutes).toBe(MAX_TIMER_MINUTES)
  })

  it('füllt die Namensliste auf und kürzt zu lange Namen', () => {
    const result = normalizeSettings({ playerCount: 5, names: ['Anna', 'x'.repeat(50)] }, ids)
    expect(result.names).toHaveLength(5)
    expect(result.names[0]).toBe('Anna')
    expect(result.names[1]).toHaveLength(MAX_NAME_LENGTH)
  })

  it('behält überzählige Namen, damit sie beim Vergrößern der Runde wieder da sind', () => {
    const result = normalizeSettings({ playerCount: 3, names: ['A', 'B', 'C', 'D', 'E'] }, ids)
    expect(result.names).toEqual(['A', 'B', 'C', 'D', 'E'])
  })

  it('fällt bei unbekannter Kategorie auf Zufall zurück', () => {
    expect(normalizeSettings({ categoryId: 'gibt-es-nicht' }, ids).categoryId).toBe(RANDOM_CATEGORY_ID)
    expect(normalizeSettings({ categoryId: 'beta' }, ids).categoryId).toBe('beta')
  })
})

describe('resolveNames', () => {
  it('ersetzt leere Namen durch „Spieler N“', () => {
    expect(resolveNames(['Anna', '', '   '], 4)).toEqual(['Anna', 'Spieler 2', 'Spieler 3', 'Spieler 4'])
  })

  it('macht doppelte Namen eindeutig (Groß-/Kleinschreibung egal)', () => {
    expect(resolveNames(['Anna', 'anna', 'ANNA '], 3)).toEqual(['Anna', 'anna 2', 'ANNA 3'])
  })

  it('kollidiert nicht mit einem Platzhalter, den jemand als Namen eingibt', () => {
    const names = resolveNames(['Spieler 2', ''], 2)
    expect(new Set(names).size).toBe(2)
  })

  it('berücksichtigt nur so viele Namen, wie Spieler eingestellt sind', () => {
    expect(resolveNames(['A', 'B', 'C', 'D'], 3)).toEqual(['A', 'B', 'C'])
  })
})

describe('pickWord', () => {
  it('wiederholt keinen Begriff, bevor alle dran waren', () => {
    const category = makeCategory('alpha', 25)
    const rng = seededRng(7)
    let used: string[] = []
    const seen: string[] = []

    for (let i = 0; i < 25; i++) {
      const result = pickWord(category, used, rng)
      seen.push(result.entry.word)
      used = result.used
    }

    expect(new Set(seen).size).toBe(25)
  })

  it('beginnt von vorn, wenn alle Begriffe gespielt sind – ohne direkte Wiederholung', () => {
    const category = makeCategory('alpha', 4)
    const rng = seededRng(3)
    let used: string[] = []
    let previous = ''

    for (let i = 0; i < 40; i++) {
      const result = pickWord(category, used, rng)
      expect(result.entry.word).not.toBe(previous)
      previous = result.entry.word
      used = result.used
      expect(used.length).toBeLessThanOrEqual(4)
    }
  })

  it('ignoriert gespeicherte Begriffe, die es nicht mehr gibt', () => {
    const category = makeCategory('alpha', 2)
    const result = pickWord(category, ['gelöscht', 'alpha-0'], seededRng(1))
    expect(result.entry.word).toBe('alpha-1')
    expect(result.used).toEqual(['alpha-0', 'alpha-1'])
  })

  it('kommt auch mit einer Kategorie aus einem einzigen Begriff zurecht', () => {
    const category = makeCategory('solo', 1)
    const first = pickWord(category, [], seededRng(1))
    const second = pickWord(category, first.used, seededRng(2))
    expect(second.entry.word).toBe('solo-0')
  })
})

describe('createRound', () => {
  it('verteilt für jede erlaubte Kombination exakt die gewünschte Zahl an Impostorn', () => {
    const rng = seededRng(42)
    for (let players = MIN_PLAYERS; players <= MAX_PLAYERS; players++) {
      for (let impostors = 1; impostors <= maxImpostors(players); impostors++) {
        const { round } = createRound({
          settings: settingsFor(players, impostors),
          categories: testCategories,
          usedWords: {},
          rng,
        })
        expect(round.players).toHaveLength(players)
        expect(round.players.filter((p) => p.isImpostor)).toHaveLength(impostors)
        expect(round.players.map((p) => p.id)).toEqual(Array.from({ length: players }, (_, i) => i))
        expect(round.players.some((p) => p.id === round.starterId)).toBe(true)
      }
    }
  })

  it('zieht Begriff und Hinweise aus der gewählten Kategorie', () => {
    const { round } = createRound({
      settings: settingsFor(4, 1, 'beta'),
      categories: testCategories,
      usedWords: {},
      rng: seededRng(5),
    })
    expect(round.category.id).toBe('beta')
    const entry = testCategories[1].words.find((w) => w.word === round.word)
    expect(entry).toBeDefined()
    expect(round.hints).toHaveLength(2)
    for (const hint of round.hints) expect(entry?.hints).toContain(hint)
  })

  it('gibt den Impostorn genau so viele Hinweise wie eingestellt', () => {
    const rng = seededRng(17)
    for (let hintCount = MIN_HINTS; hintCount <= MAX_HINTS; hintCount++) {
      for (let i = 0; i < 40; i++) {
        const { round } = createRound({
          settings: settingsFor(5, 2, 'alpha', hintCount),
          categories: testCategories,
          usedWords: {},
          rng,
        })
        const entry = testCategories[0].words.find((w) => w.word === round.word)
        expect(round.hints).toHaveLength(hintCount)
        expect(new Set(round.hints).size).toBe(hintCount)
        for (const hint of round.hints) expect(entry?.hints).toContain(hint)
      }
    }
  })

  it('zeigt bei drei Hinweisen alle Hinweise des Begriffs', () => {
    const { round } = createRound({
      settings: settingsFor(4, 1, 'alpha', 3),
      categories: testCategories,
      usedWords: {},
      rng: seededRng(4),
    })
    const entry = testCategories[0].words.find((w) => w.word === round.word)
    expect([...round.hints].sort()).toEqual([...(entry?.hints ?? [])].sort())
  })

  it('wechselt bei einem Hinweis zwischen den drei möglichen ab', () => {
    const single = [makeCategory('solo', 1)]
    const rng = seededRng(23)
    const seen = new Set<string>()
    for (let i = 0; i < 60; i++) {
      const { round } = createRound({
        settings: settingsFor(3, 1, 'solo', 1),
        categories: single,
        usedWords: {},
        rng,
      })
      seen.add(round.hints[0])
    }
    expect(seen.size).toBe(3)
  })

  it('fängt ungültige Hinweis-Anzahlen ab', () => {
    const tooMany = createRound({ settings: settingsFor(4, 1, 'alpha', 9), categories: testCategories, usedWords: {}, rng: seededRng(2) })
    const tooFew = createRound({ settings: settingsFor(4, 1, 'alpha', 0), categories: testCategories, usedWords: {}, rng: seededRng(2) })
    expect(tooMany.round.hints).toHaveLength(MAX_HINTS)
    expect(tooFew.round.hints).toHaveLength(MIN_HINTS)
  })

  it('wählt bei „Zufall“ irgendeine vorhandene Kategorie', () => {
    const rng = seededRng(11)
    const seen = new Set<string>()
    for (let i = 0; i < 60; i++) {
      const { round } = createRound({
        settings: settingsFor(4, 1, RANDOM_CATEGORY_ID),
        categories: testCategories,
        usedWords: {},
        rng,
      })
      seen.add(round.category.id)
    }
    expect([...seen].sort()).toEqual(['alpha', 'beta'])
  })

  it('merkt sich gespielte Begriffe je Kategorie und wiederholt sie nicht', () => {
    const rng = seededRng(99)
    let usedWords: UsedWords = {}
    const words: string[] = []

    for (let i = 0; i < 5; i++) {
      const result = createRound({
        settings: settingsFor(5, 2, 'alpha'),
        categories: testCategories,
        usedWords,
        rng,
      })
      usedWords = result.usedWords
      words.push(result.round.word)
    }

    expect(new Set(words).size).toBe(5)
    expect(usedWords.alpha).toHaveLength(5)
    expect(usedWords.beta).toBeUndefined()
  })

  it('verteilt Impostor-Rolle und Startspieler über viele Runden gleichmäßig', () => {
    const rng = seededRng(2027)
    const rounds = 6000
    const impostorHits = [0, 0, 0, 0, 0]
    const starterHits = [0, 0, 0, 0, 0]

    for (let i = 0; i < rounds; i++) {
      const { round } = createRound({
        settings: settingsFor(5, 2),
        categories: testCategories,
        usedWords: {},
        rng,
      })
      for (const player of round.players) if (player.isImpostor) impostorHits[player.id]++
      starterHits[round.starterId]++
    }

    // Erwartet: 2/5 der Runden Impostor, 1/5 der Runden Startspieler – mit großzügiger Toleranz.
    for (const hits of impostorHits) expect(hits / rounds).toBeCloseTo(0.4, 1)
    for (const hits of starterHits) expect(hits / rounds).toBeCloseTo(0.2, 1)
  })

  it('übernimmt eingetragene Namen und ergänzt fehlende', () => {
    const { round } = createRound({
      settings: { ...settingsFor(3, 1), names: ['Mia', '', 'Mia'] },
      categories: testCategories,
      usedWords: {},
      rng: seededRng(1),
    })
    expect(round.players.map((p) => p.name)).toEqual(['Mia', 'Spieler 2', 'Mia 2'])
  })

  it('wirft einen Fehler, wenn es keine Kategorie gibt', () => {
    expect(() => createRound({ settings: settingsFor(3, 1), categories: [], usedWords: {} })).toThrow()
  })
})

describe('Reihenfolge beim Herumreichen', () => {
  it('enthält jeden Spieler genau einmal', () => {
    const rng = seededRng(5)
    for (let players = MIN_PLAYERS; players <= MAX_PLAYERS; players++) {
      const order = shufflePassOrder(players, undefined, rng)
      expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: players }, (_, i) => i))
    }
  })

  it('ist nie zweimal hintereinander dieselbe', () => {
    const rng = seededRng(6)
    for (const players of [2, 3, 4, 6]) {
      let previous = shufflePassOrder(players, undefined, rng)
      for (let i = 0; i < 500; i++) {
        const next = shufflePassOrder(players, previous, rng)
        expect(next).not.toEqual(previous)
        previous = next
      }
    }
  })

  it('lässt jeden Spieler ungefähr gleich oft anfangen', () => {
    const rng = seededRng(7)
    const firstHits = [0, 0, 0, 0, 0, 0]
    let previous: number[] | undefined
    const rounds = 6000
    for (let i = 0; i < rounds; i++) {
      previous = shufflePassOrder(6, previous, rng)
      firstHits[previous[0]]++
    }
    for (const hits of firstHits) expect(hits / rounds).toBeCloseTo(1 / 6, 1)
  })

  it('wird von createRound mitgeliefert und wechselt von Runde zu Runde', () => {
    const rng = seededRng(8)
    const orders = new Set<string>()
    let previousOrder: number[] | undefined
    for (let i = 0; i < 30; i++) {
      const { round } = createRound({
        settings: settingsFor(6, 2),
        categories: testCategories,
        usedWords: {},
        previousOrder,
        rng,
      })
      expect([...round.order].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5])
      expect(round.order).not.toEqual(previousOrder)
      previousOrder = round.order
      orders.add(round.order.join(','))
    }
    expect(orders.size).toBeGreaterThan(20)
  })
})

describe('shuffle', () => {
  it('behält alle Elemente und verändert das Original nicht', () => {
    const original = [1, 2, 3, 4, 5, 6]
    const copy = [...original]
    const result = shuffle(original, seededRng(8))
    expect(original).toEqual(copy)
    expect([...result].sort()).toEqual(copy)
  })
})
