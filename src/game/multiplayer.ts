/**
 * Spielen mit mehreren Handys – ganz ohne Server.
 *
 * Die Handys tauschen keine Daten aus. Stattdessen ist der Spielcode der „Bauplan“ der Partie:
 * Er enthält die Einstellungen und eine Zufallszahl. Jedes Handy berechnet daraus für jede Runde
 * exakt dasselbe Ergebnis (Begriff, Impostor, Startspieler) und zeigt nur die Karte des eigenen
 * Spielers an. Deshalb funktioniert das auch ohne Internet.
 *
 * Damit alle wirklich dasselbe berechnen, müssen sie dieselben Begriffslisten haben. Das sichert
 * ein Fingerabdruck der Daten ab, der im Code und im Beitrittslink steckt.
 */
import { RANDOM_CATEGORY_ID, type Category, type Round } from '../types'
import { defaultName, MAX_HINTS, MAX_PLAYERS, maxImpostors, MIN_HINTS, MIN_PLAYERS } from './logic'
import { cryptoRng, pick, randomInt, shuffle, type Rng } from './random'

/** Ändert sich die Art, wie Runden berechnet werden, muss diese Zahl erhöht werden. */
const RULES_VERSION = 1

export const CODE_LENGTH = 6

/** Crockford-Base32: keine verwechselbaren Zeichen (I, L, O, U fehlen). */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

// Aufbau der 30 Bit eines Codes: 4 Bit Fingerabdruck · 13 Bit Einstellungen · 13 Bit Zufall
const FINGERPRINT_BITS = 4
const SETTINGS_BITS = 13
const SEED_BITS = 13
const MASK_30 = 0x3fffffff
const CATEGORY_SLOTS = 16 // Platz 0 = Zufall, 1–15 = Kategorien in Anzeige-Reihenfolge
const HINT_OPTIONS = MAX_HINTS - MIN_HINTS + 1

/** Alle erlaubten Kombinationen aus Spielerzahl und Impostor-Zahl. */
const PLAYER_PAIRS: Array<[players: number, impostors: number]> = []
for (let players = MIN_PLAYERS; players <= MAX_PLAYERS; players++) {
  for (let impostors = 1; impostors <= maxImpostors(players); impostors++) {
    PLAYER_PAIRS.push([players, impostors])
  }
}

/** Was jedes Handy über die Partie wissen muss. */
export interface GameConfig {
  playerCount: number
  impostorCount: number
  hintCount: number
  categoryId: string
}

/** Der Stand einer Mehr-Handy-Partie auf einem einzelnen Gerät. */
export interface MultiSession {
  code: string
  config: GameConfig
  /** Namen aller Spieler – null, wenn der Code von Hand eingetippt wurde (dann gibt es nur Nummern) */
  names: string[] | null
  /** Platz des Spielers, dem dieses Handy gehört – null, solange er noch nicht gewählt ist */
  seat: number | null
  /** true bei persönlichem QR-Code: Der Platz ist fest vorgegeben und lässt sich nicht wechseln. */
  seatLocked: boolean
  role: 'host' | 'guest'
  /** Aktuelle Runde, beginnend bei 1 */
  round: number
}

// ── Fingerabdruck der Begriffslisten ─────────────────────────────────────────────────────────────

const fingerprintCache = new WeakMap<readonly Category[], number>()

/** 32-Bit-Prüfsumme (FNV-1a) über alles, was in die Berechnung einer Runde einfließt. */
export function dataFingerprint(categories: readonly Category[]): number {
  const cached = fingerprintCache.get(categories)
  if (cached !== undefined) return cached

  let hash = 0x811c9dc5
  const feed = (text: string) => {
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i)
      hash = Math.imul(hash, 0x01000193)
    }
    hash ^= 0xff
    hash = Math.imul(hash, 0x01000193)
  }

  feed(`regeln:${RULES_VERSION}`)
  for (const category of categories) {
    feed(category.id)
    for (const entry of category.words) {
      feed(entry.word)
      for (const hint of entry.hints) feed(hint)
    }
  }

  const result = hash >>> 0
  fingerprintCache.set(categories, result)
  return result
}

export function fingerprintText(categories: readonly Category[]): string {
  return dataFingerprint(categories).toString(16).padStart(8, '0')
}

// ── Spielcode ───────────────────────────────────────────────────────────────────────────────────

/** Multiplikation modulo 2^30 */
function mul30(a: number, b: number): number {
  return Math.imul(a, b) & MASK_30
}

/** Kehrwert einer ungeraden Zahl modulo 2^30 (Newton-Verfahren) */
function inverse30(a: number): number {
  let inverse = a
  for (let i = 0; i < 5; i++) inverse = Math.imul(inverse, 2 - Math.imul(a, inverse))
  return inverse & MASK_30
}

const MIX_A = 0x2545f491
const MIX_B = 0x1b873593
const MIX_A_INVERSE = inverse30(MIX_A)
const MIX_B_INVERSE = inverse30(MIX_B)

/** Verwürfelt die 30 Bit umkehrbar, damit ähnliche Einstellungen nicht ähnliche Codes ergeben. */
function scramble(value: number): number {
  let x = mul30(value, MIX_A)
  x ^= x >>> 15
  x = mul30(x, MIX_B)
  x ^= x >>> 15
  return x
}

function unscramble(value: number): number {
  let x = value ^ (value >>> 15)
  x = mul30(x, MIX_B_INVERSE)
  x ^= x >>> 15
  return mul30(x, MIX_A_INVERSE)
}

function categorySlot(categoryId: string, categories: readonly Category[]): number {
  if (categoryId === RANDOM_CATEGORY_ID) return 0
  const index = categories.findIndex((category) => category.id === categoryId)
  if (index < 0) throw new Error(`Unbekannte Kategorie: ${categoryId}`)
  if (index + 1 >= CATEGORY_SLOTS) throw new Error('Der Spielcode bietet nur Platz für 15 Kategorien.')
  return index + 1
}

/** Erzeugt den 6-stelligen Code für eine neue Partie. */
export function createGameCode(
  config: GameConfig,
  categories: readonly Category[],
  rng: Rng = cryptoRng,
): string {
  const pairIndex = PLAYER_PAIRS.findIndex(
    ([players, impostors]) => players === config.playerCount && impostors === config.impostorCount,
  )
  if (pairIndex < 0) throw new Error('Ungültige Kombination aus Spielern und Impostorn.')
  if (config.hintCount < MIN_HINTS || config.hintCount > MAX_HINTS) throw new Error('Ungültige Hinweis-Anzahl.')

  const settings =
    (pairIndex * HINT_OPTIONS + (config.hintCount - MIN_HINTS)) * CATEGORY_SLOTS +
    categorySlot(config.categoryId, categories)
  const fingerprint = dataFingerprint(categories) & ((1 << FINGERPRINT_BITS) - 1)
  const seed = randomInt(1 << SEED_BITS, rng)

  let value = scramble((fingerprint << (SETTINGS_BITS + SEED_BITS)) | (settings << SEED_BITS) | seed)
  let code = ''
  for (let i = 0; i < CODE_LENGTH; i++) {
    code = ALPHABET[value & 31] + code
    value >>>= 5
  }
  return code
}

/** Bringt eine Eingabe in Form: Großbuchstaben, ohne Leerzeichen, verwechselbare Zeichen korrigiert. */
export function normalizeCodeInput(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .slice(0, CODE_LENGTH)
}

export type DecodeResult =
  | { ok: true; code: string; config: GameConfig }
  /** „format“: zu kurz oder unerlaubte Zeichen · „unknown“: Tippfehler oder andere App-Version */
  | { ok: false; reason: 'format' | 'unknown' }

/** Liest die Einstellungen aus einem Code – oder meldet, warum das nicht geht. */
export function decodeGameCode(input: string, categories: readonly Category[]): DecodeResult {
  const code = normalizeCodeInput(input)
  if (code.length !== CODE_LENGTH) return { ok: false, reason: 'format' }

  let value = 0
  for (const char of code) {
    const digit = ALPHABET.indexOf(char)
    if (digit < 0) return { ok: false, reason: 'format' }
    value = (value << 5) | digit
  }
  value = unscramble(value)

  const fingerprint = value >>> (SETTINGS_BITS + SEED_BITS)
  const settings = (value >>> SEED_BITS) & ((1 << SETTINGS_BITS) - 1)
  if (fingerprint !== (dataFingerprint(categories) & ((1 << FINGERPRINT_BITS) - 1))) {
    return { ok: false, reason: 'unknown' }
  }

  const slot = settings % CATEGORY_SLOTS
  const rest = Math.floor(settings / CATEGORY_SLOTS)
  const hintCount = (rest % HINT_OPTIONS) + MIN_HINTS
  const pair = PLAYER_PAIRS[Math.floor(rest / HINT_OPTIONS)]
  if (!pair || slot > categories.length) return { ok: false, reason: 'unknown' }

  return {
    ok: true,
    code,
    config: {
      playerCount: pair[0],
      impostorCount: pair[1],
      hintCount,
      categoryId: slot === 0 ? RANDOM_CATEGORY_ID : categories[slot - 1].id,
    },
  }
}

// ── Beitrittslink (steckt im QR-Code) ────────────────────────────────────────────────────────────

export interface Invite {
  code: string
  /** Fester Platz bei persönlichem QR-Code, sonst null (der Spieler wählt selbst) */
  seat: number | null
  names: string[]
  /** Fingerabdruck der Begriffslisten des Hosts, 8 Hex-Zeichen */
  fingerprint: string
}

const INVITE_PREFIX = '#j='

/** Baut den Link, den der QR-Code enthält: Code, ggf. Platz, Fingerabdruck und alle Namen. */
export function buildInviteLink(baseUrl: string, invite: Invite): string {
  const names = invite.names.map((name) => encodeURIComponent(name)).join(',')
  return `${baseUrl.replace(/#.*$/, '')}${INVITE_PREFIX}${invite.code}.${invite.seat ?? ''}.${invite.fingerprint}.${names}`
}

/** Liest einen Beitrittslink aus dem Hash der Adresse. Liefert null, wenn es keiner ist. */
export function parseInviteHash(hash: string): Invite | null {
  if (!hash.startsWith(INVITE_PREFIX)) return null

  const [code, seatText, fingerprint, ...rest] = hash.slice(INVITE_PREFIX.length).split('.')
  const namesText = rest.join('.')
  if (!code || fingerprint === undefined || !/^[0-9a-f]{8}$/.test(fingerprint)) return null
  if (seatText !== '' && !/^\d{1,2}$/.test(seatText ?? '')) return null

  let names: string[]
  try {
    names = namesText === '' ? [] : namesText.split(',').map((name) => decodeURIComponent(name))
  } catch {
    return null
  }

  return {
    code: normalizeCodeInput(code),
    seat: seatText === '' ? null : Number(seatText),
    names,
    fingerprint,
  }
}

// ── Runden berechnen ────────────────────────────────────────────────────────────────────────────

/**
 * Zufallsgenerator, der aus demselben Text immer dieselbe Zahlenfolge erzeugt
 * (xmur3 als Hash, mulberry32 als Generator) – das Herzstück des Ganzen.
 */
export function seededRng(text: string): Rng {
  let hash = 1779033703 ^ text.length
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 3432918353)
    hash = (hash << 13) | (hash >>> 19)
  }
  hash = Math.imul(hash ^ (hash >>> 16), 2246822507)
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909)
  let state = (hash ^ (hash >>> 16)) >>> 0

  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function categoryOfRound(
  code: string,
  config: GameConfig,
  categories: readonly Category[],
  round: number,
): Category {
  if (config.categoryId === RANDOM_CATEGORY_ID) {
    return pick(categories, seededRng(`${code}|kategorie|${round}`))
  }
  const category = categories.find((c) => c.id === config.categoryId)
  if (!category) throw new Error(`Unbekannte Kategorie: ${config.categoryId}`)
  return category
}

/**
 * Berechnet eine Runde allein aus Code und Rundennummer. Jedes Handy kommt zum selben Ergebnis.
 * Begriffe wiederholen sich nicht: Jede Kategorie hat pro Partie eine feste, gemischte Reihenfolge,
 * die Runde für Runde abgearbeitet wird.
 */
export function deriveRound(
  session: Pick<MultiSession, 'code' | 'config' | 'names'>,
  categories: readonly Category[],
  round: number,
): Round {
  const { code, config, names } = session
  const category = categoryOfRound(code, config, categories, round)

  // Wie oft war diese Kategorie in früheren Runden schon dran?
  let earlierRounds = round - 1
  if (config.categoryId === RANDOM_CATEGORY_ID) {
    earlierRounds = 0
    for (let r = 1; r < round; r++) {
      if (categoryOfRound(code, config, categories, r).id === category.id) earlierRounds++
    }
  }

  const wordOrder = shuffle(category.words, seededRng(`${code}|begriffe|${category.id}`))
  const entry = wordOrder[earlierRounds % wordOrder.length]

  const rng = seededRng(`${code}|runde|${round}`)
  const hints = shuffle(entry.hints, rng).slice(0, config.hintCount)
  const ids = Array.from({ length: config.playerCount }, (_, index) => index)
  const impostorIds = new Set(shuffle(ids, rng).slice(0, config.impostorCount))
  const starterId = randomInt(config.playerCount, rng)

  return {
    players: ids.map((id) => ({
      id,
      name: names?.[id] ?? defaultName(id),
      isImpostor: impostorIds.has(id),
    })),
    category: { id: category.id, name: category.name, emoji: category.emoji, colors: category.colors },
    word: entry.word,
    hints,
    starterId,
    order: ids,
  }
}

/** Prüft einen gespeicherten oder per Link empfangenen Stand und repariert, was sich reparieren lässt. */
export function validateSession(value: unknown, categories: readonly Category[]): MultiSession | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Partial<MultiSession>
  if (typeof raw.code !== 'string') return null

  const decoded = decodeGameCode(raw.code, categories)
  if (!decoded.ok) return null
  const { playerCount } = decoded.config

  const names =
    Array.isArray(raw.names) && raw.names.length === playerCount && raw.names.every((n) => typeof n === 'string')
      ? raw.names
      : null
  const seat =
    typeof raw.seat === 'number' && Number.isInteger(raw.seat) && raw.seat >= 0 && raw.seat < playerCount
      ? raw.seat
      : null
  const round = typeof raw.round === 'number' && Number.isInteger(raw.round) && raw.round >= 1 ? raw.round : 1

  return {
    code: decoded.code,
    config: decoded.config,
    names,
    seat,
    seatLocked: raw.seatLocked === true && seat !== null,
    role: raw.role === 'host' ? 'host' : 'guest',
    round,
  }
}
