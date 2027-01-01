import { describe, expect, it } from 'vitest'
import { RANDOM_CATEGORY_ID, type Category } from '../types'
import { MAX_HINTS, MAX_PLAYERS, maxImpostors, MIN_HINTS, MIN_PLAYERS } from './logic'
import {
  buildInviteLink,
  CODE_LENGTH,
  createGameCode,
  dataFingerprint,
  decodeGameCode,
  deriveRound,
  fingerprintText,
  normalizeCodeInput,
  parseInviteHash,
  seededRng,
  validateSession,
  type GameConfig,
  type MultiSession,
} from './multiplayer'

function makeCategory(id: string, size: number, order = 1): Category {
  return {
    id,
    name: id,
    emoji: '🧪',
    tagline: '',
    order,
    colors: ['#000000', '#ffffff'],
    words: Array.from({ length: size }, (_, i) => ({
      word: `${id}-${i}`,
      hints: [`${id}-${i}-a`, `${id}-${i}-b`, `${id}-${i}-c`],
    })),
  }
}

const categories = [makeCategory('alpha', 12, 1), makeCategory('beta', 7, 2), makeCategory('gamma', 5, 3)]
const config: GameConfig = { playerCount: 6, impostorCount: 2, hintCount: 2, categoryId: 'beta' }

function session(code: string, overrides: Partial<MultiSession> = {}): MultiSession {
  const decoded = decodeGameCode(code, categories)
  if (!decoded.ok) throw new Error('Code ungültig')
  return { code, config: decoded.config, names: null, seat: 0, seatLocked: false, role: 'host', round: 1, ...overrides }
}

describe('Spielcode', () => {
  it('besteht aus 6 eindeutig lesbaren Zeichen', () => {
    for (let i = 0; i < 200; i++) {
      const code = createGameCode(config, categories)
      expect(code).toHaveLength(CODE_LENGTH)
      expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{6}$/)
    }
  })

  it('transportiert jede erlaubte Kombination von Einstellungen verlustfrei', () => {
    const rng = seededRng('codes')
    let combinations = 0
    for (let playerCount = MIN_PLAYERS; playerCount <= MAX_PLAYERS; playerCount++) {
      for (let impostorCount = 1; impostorCount <= maxImpostors(playerCount); impostorCount++) {
        for (let hintCount = MIN_HINTS; hintCount <= MAX_HINTS; hintCount++) {
          for (const categoryId of [RANDOM_CATEGORY_ID, ...categories.map((c) => c.id)]) {
            const original = { playerCount, impostorCount, hintCount, categoryId }
            const code = createGameCode(original, categories, rng)
            expect(decodeGameCode(code, categories)).toEqual({ ok: true, code, config: original })
            combinations++
          }
        }
      }
    }
    expect(combinations).toBe(90 * 3 * 4)
  })

  it('erzeugt für dieselben Einstellungen viele verschiedene Codes', () => {
    const codes = new Set(Array.from({ length: 300 }, () => createGameCode(config, categories)))
    expect(codes.size).toBeGreaterThan(280)
  })

  it('verzeiht Kleinschreibung, Leerzeichen und verwechselte Zeichen', () => {
    expect(normalizeCodeInput(' k7-m2 xq ')).toBe('K7M2XQ')
    expect(normalizeCodeInput('oil0i1')).toBe('011011')
    expect(normalizeCodeInput('ABCDEFGHIJ')).toHaveLength(CODE_LENGTH)

    const code = createGameCode(config, categories)
    const sloppy = ` ${code.slice(0, 3).toLowerCase()} ${code.slice(3).toLowerCase()} `
    expect(decodeGameCode(sloppy, categories)).toMatchObject({ ok: true, code })
  })

  it('lehnt unvollständige Eingaben ab', () => {
    expect(decodeGameCode('', categories)).toEqual({ ok: false, reason: 'format' })
    expect(decodeGameCode('ABC', categories)).toEqual({ ok: false, reason: 'format' })
    expect(decodeGameCode('ABCDEU', categories)).toEqual({ ok: false, reason: 'format' })
  })

  it('erkennt die meisten Tippfehler', () => {
    const rng = seededRng('tippfehler')
    const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
    let rejected = 0
    const attempts = 2000
    for (let i = 0; i < attempts; i++) {
      const code = createGameCode(config, categories, rng)
      const position = Math.floor(rng() * CODE_LENGTH)
      let replacement = code[position]
      while (replacement === code[position]) replacement = alphabet[Math.floor(rng() * alphabet.length)]
      const typo = code.slice(0, position) + replacement + code.slice(position + 1)
      if (!decodeGameCode(typo, categories).ok) rejected++
    }
    // 4 Prüfbits fangen 15 von 16 Fehlern ab, dazu kommen ungültige Einstellungen.
    expect(rejected / attempts).toBeGreaterThan(0.9)
  })

  it('weist Codes zurück, die mit anderen Begriffslisten erstellt wurden', () => {
    let rejected = 0
    for (let size = 13; size < 45; size++) {
      const otherCategories = [makeCategory('alpha', size, 1), categories[1], categories[2]]
      const foreignCode = createGameCode(config, otherCategories)
      if (!decodeGameCode(foreignCode, categories).ok) rejected++
    }
    expect(rejected).toBeGreaterThan(24)
  })
})

describe('Fingerabdruck', () => {
  it('ist stabil und ändert sich mit jedem Begriff und jedem Hinweis', () => {
    const base = dataFingerprint(categories)
    expect(dataFingerprint([...categories])).toBe(base)
    expect(fingerprintText(categories)).toMatch(/^[0-9a-f]{8}$/)

    const changedWord = structuredClone(categories)
    changedWord[1].words[3].word = 'anders'
    const changedHint = structuredClone(categories)
    changedHint[2].words[0].hints[2] = 'anders'
    const reordered = [categories[1], categories[0], categories[2]]

    expect(dataFingerprint(changedWord)).not.toBe(base)
    expect(dataFingerprint(changedHint)).not.toBe(base)
    expect(dataFingerprint(reordered)).not.toBe(base)
  })
})

describe('Beitrittslink', () => {
  const base = 'https://example.org/Imposter/'

  it('übersteht den Weg durch die Adresszeile – auch mit Sonderzeichen in Namen', () => {
    const invite = {
      code: 'K7M2XQ',
      seat: null,
      names: ['Jürgen', 'Zoë', 'A.J.', 'Müller, Tim', 'Li 李', '🎉 Ben', 'a#b?c=d&e'],
      fingerprint: 'a1b2c3d4',
    }
    const link = buildInviteLink(base, invite)
    expect(link.startsWith(`${base}#j=K7M2XQ..a1b2c3d4.`)).toBe(true)
    expect(parseInviteHash(new URL(link).hash)).toEqual(invite)
  })

  it('enthält beim persönlichen Link den festen Platz', () => {
    const invite = { code: 'K7M2XQ', seat: 4, names: ['A', 'B', 'C', 'D', 'E'], fingerprint: '00ff00ff' }
    expect(parseInviteHash(new URL(buildInviteLink(base, invite)).hash)).toEqual(invite)
  })

  it('hängt sich nicht an einen alten Link in der Adresse', () => {
    const link = buildInviteLink(`${base}#j=ALT`, { code: 'NEU123', seat: null, names: [], fingerprint: '12345678' })
    expect(link).toBe(`${base}#j=NEU123..12345678.`)
  })

  it('ignoriert alles, was kein Beitrittslink ist', () => {
    for (const hash of ['', '#', '#foo', '#j=', '#j=ABC', '#j=K7M2XQ.x.a1b2c3d4.A', '#j=K7M2XQ..kurz.A', '#j=K7M2XQ..a1b2c3d4.%E0%A4%A']) {
      expect(parseInviteHash(hash), hash).toBeNull()
    }
  })
})

describe('deriveRound', () => {
  it('liefert auf jedem Handy dasselbe Ergebnis', () => {
    const code = createGameCode(config, categories)
    for (let round = 1; round <= 10; round++) {
      const onHost = deriveRound(session(code), categories, round)
      const onGuest = deriveRound(session(code, { role: 'guest', seat: 3 }), categories, round)
      expect(onGuest).toEqual(onHost)
    }
  })

  it('hält sich an Spielerzahl, Impostor-Zahl, Hinweis-Zahl und Kategorie', () => {
    const rng = seededRng('einstellungen')
    for (let playerCount = MIN_PLAYERS; playerCount <= MAX_PLAYERS; playerCount += 3) {
      for (let impostorCount = 1; impostorCount <= maxImpostors(playerCount); impostorCount++) {
        for (let hintCount = MIN_HINTS; hintCount <= MAX_HINTS; hintCount++) {
          const code = createGameCode({ playerCount, impostorCount, hintCount, categoryId: 'alpha' }, categories, rng)
          const round = deriveRound(session(code), categories, 3)
          const entry = categories[0].words.find((w) => w.word === round.word)
          expect(round.players).toHaveLength(playerCount)
          expect(round.players.filter((p) => p.isImpostor)).toHaveLength(impostorCount)
          expect(round.category.id).toBe('alpha')
          expect(entry).toBeDefined()
          expect(round.hints).toHaveLength(hintCount)
          expect(new Set(round.hints).size).toBe(hintCount)
          for (const hint of round.hints) expect(entry?.hints).toContain(hint)
          expect(round.starterId).toBeGreaterThanOrEqual(0)
          expect(round.starterId).toBeLessThan(playerCount)
        }
      }
    }
  })

  it('wiederholt in einer festen Kategorie keinen Begriff, bevor alle dran waren', () => {
    const code = createGameCode({ ...config, categoryId: 'alpha' }, categories)
    const words = Array.from({ length: 12 }, (_, i) => deriveRound(session(code), categories, i + 1).word)
    expect(new Set(words).size).toBe(12)
    // Danach beginnt die Liste von vorn.
    expect(deriveRound(session(code), categories, 13).word).toBe(words[0])
  })

  it('mischt bei „Zufall“ die Kategorien und wiederholt trotzdem keinen Begriff', () => {
    const code = createGameCode({ ...config, categoryId: RANDOM_CATEGORY_ID }, categories, seededRng('zufall'))
    const rounds = Array.from({ length: 15 }, (_, i) => deriveRound(session(code), categories, i + 1))
    expect(new Set(rounds.map((r) => r.category.id)).size).toBeGreaterThan(1)

    const perCategory = new Map<string, string[]>()
    for (const round of rounds) {
      perCategory.set(round.category.id, [...(perCategory.get(round.category.id) ?? []), round.word])
    }
    for (const [categoryId, words] of perCategory) {
      const size = categories.find((c) => c.id === categoryId)?.words.length ?? 0
      expect(new Set(words.slice(0, size)).size, categoryId).toBe(Math.min(words.length, size))
    }
  })

  it('verteilt Impostor-Rolle und Startspieler über viele Partien gleichmäßig', () => {
    const rng = seededRng('fairness')
    const games = 3000
    const impostorHits = Array.from({ length: 6 }, () => 0)
    const starterHits = Array.from({ length: 6 }, () => 0)
    for (let i = 0; i < games; i++) {
      const round = deriveRound(session(createGameCode(config, categories, rng)), categories, 1 + (i % 5))
      for (const player of round.players) if (player.isImpostor) impostorHits[player.id]++
      starterHits[round.starterId]++
    }
    for (const hits of impostorHits) expect(hits / games).toBeCloseTo(2 / 6, 1)
    for (const hits of starterHits) expect(hits / games).toBeCloseTo(1 / 6, 1)
  })

  it('wechselt von Runde zu Runde', () => {
    const code = createGameCode(config, categories, seededRng('wechsel'))
    const impostorSets = new Set<string>()
    for (let round = 1; round <= 12; round++) {
      const derived = deriveRound(session(code), categories, round)
      impostorSets.add(derived.players.filter((p) => p.isImpostor).map((p) => p.id).join(','))
    }
    expect(impostorSets.size).toBeGreaterThan(3)
  })

  it('nutzt die Namen aus dem Link und sonst Platznummern', () => {
    const code = createGameCode({ ...config, playerCount: 3, impostorCount: 1 }, categories)
    const named = deriveRound(session(code, { names: ['Anna', 'Ben', 'Cem'] }), categories, 1)
    const numbered = deriveRound(session(code), categories, 1)
    expect(named.players.map((p) => p.name)).toEqual(['Anna', 'Ben', 'Cem'])
    expect(numbered.players.map((p) => p.name)).toEqual(['Spieler 1', 'Spieler 2', 'Spieler 3'])
    expect(named.players.map((p) => p.isImpostor)).toEqual(numbered.players.map((p) => p.isImpostor))
  })
})

describe('validateSession', () => {
  const code = createGameCode({ ...config, playerCount: 4, impostorCount: 1 }, categories)

  it('übernimmt einen gültigen Stand', () => {
    const stored = { code, names: ['A', 'B', 'C', 'D'], seat: 2, seatLocked: true, role: 'guest', round: 5, config: {} }
    expect(validateSession(stored, categories)).toMatchObject({
      code,
      names: ['A', 'B', 'C', 'D'],
      seat: 2,
      seatLocked: true,
      role: 'guest',
      round: 5,
      config: { playerCount: 4, impostorCount: 1 },
    })
  })

  it('verwirft Unsinn und repariert Einzelwerte', () => {
    expect(validateSession(null, categories)).toBeNull()
    expect(validateSession({ code: 'kaputt' }, categories)).toBeNull()
    expect(validateSession({ code, names: ['nur', 'zwei'], seat: 99, round: -3, seatLocked: true }, categories)).toMatchObject({
      names: null,
      seat: null,
      seatLocked: false,
      round: 1,
      role: 'guest',
    })
  })
})
