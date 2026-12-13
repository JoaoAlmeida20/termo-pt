// Versus wire protocol, shared by the client (src/versus) and the server (worker/).
// Pure types + tiny helpers only: no Vue, no DOM, no Workers APIs.
import type { EvaluatedGuess } from '../engine/types'

export const PROTOCOL_VERSION = 4

export const LIMITS = {
  /** Everyone in a lobby, including those spectating a round they joined mid-way. */
  maxPlayers: 8,
  nameLength: 10,
  messageBytes: 1024,
  countdownMs: 3000,
  /** A round with no connected, still-guessing player ends as a draw after this. */
  disconnectGraceMs: 30_000,
  /** Lobbies with nobody connected are wiped after this. */
  idleExpiryMs: 60 * 60 * 1000,
} as const

export const BEST_OF = [1, 3, 5] as const
export type BestOf = (typeof BEST_OF)[number]
export const MAX_GUESSES_RANGE = [4, 10] as const
/** Word lengths with lists in src/data (the server bundles exactly these). */
export const WORD_LENGTHS = [3, 4, 5, 6, 7, 8] as const

// Lobby codes: no 0/O/1/I to avoid misreading.
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 5
export const CODE_PATTERN = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`)

export function normalizeCode(raw: string): string | null {
  const code = raw.trim().toUpperCase()
  return CODE_PATTERN.test(code) ? code : null
}

export function randomCode(random: () => number = Math.random): string {
  let code = ''
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)]
  return code
}

export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const name = raw.replace(/\s+/g, ' ').trim().slice(0, LIMITS.nameLength)
  return name || null
}

export type PlayerId = string
/** Letterless guess, one char per tile: C(orrect) / P(resent) / A(bsent). */
export type Pattern = string

export type Phase = 'lobby' | 'countdown' | 'playing' | 'roundOver' | 'matchOver'

export interface LobbySettings {
  bestOf: BestOf
  wordLength: number
  maxGuesses: number
}

export const DEFAULT_SETTINGS: LobbySettings = { bestOf: 1, wordLength: 5, maxGuesses: 6 }

export interface PlayerView {
  id: PlayerId
  name: string
  role: 'player' | 'spectator'
  connected: boolean
  ready: boolean
  isHost: boolean
  wins: number
  /** Taking part in the current/last round. */
  inRound: boolean
  /** Current round (or last round while in roundOver), letterless. */
  patterns: Pattern[]
  solved: boolean
  /** Out of guesses or forfeited. */
  out: boolean
}

export interface RoundSummary {
  round: number
  /** Match length and board shape the round was played with (the host may change settings afterwards). */
  bestOf: BestOf
  maxGuesses: number
  wordLength: number
  winner: PlayerId | null
  answer: string
  /** Time from round start to the winning guess (server clock). */
  timeMs: number | null
  /** Every participant's full board, letters included. */
  boards: Record<PlayerId, EvaluatedGuess[]>
  /** Name and wins of everyone in the lobby when the round ended, so results survive people leaving. */
  players: Record<PlayerId, { name: string; wins: number }>
}

export interface LobbyView {
  code: string
  phase: Phase
  settings: LobbySettings
  players: PlayerView[]
  /** 1-based number of the current/last round in this match; 0 before the first. */
  round: number
  /** Winners of the rounds played so far in this match (null = draw). */
  history: (PlayerId | null)[]
  countdownEndsInMs: number | null
  roundElapsedMs: number | null
  lastRound: RoundSummary | null
  matchWinner: PlayerId | null
  /** The recipient's own rows in the current round (with letters), for reconnects. */
  yourRows: EvaluatedGuess[]
}

export type ClientMessage =
  | { t: 'hello'; v: number; playerId: string; name: string; create: boolean }
  | { t: 'setName'; name: string }
  | { t: 'configure'; settings: Partial<LobbySettings> }
  | { t: 'ready'; ready: boolean }
  | { t: 'guess'; seq: number; word: string }
  | { t: 'forfeit' }
  | { t: 'leave' }
  /** Host only: remove a disconnected member. */
  | { t: 'kick'; playerId: string }

export type ErrorCode = 'version' | 'not-found' | 'code-taken' | 'full' | 'bad-request' | 'replaced'

export type GuessRejection = 'invalid' | 'not-playing' | 'no-guesses-left' | 'not-in-round'

export type ServerMessage =
  | { t: 'snapshot'; you: PlayerId; state: LobbyView }
  | { t: 'guessResult'; seq: number; ok: true; row: EvaluatedGuess }
  | { t: 'guessResult'; seq: number; ok: false; reason: GuessRejection }
  | { t: 'progress'; playerId: PlayerId; rowIndex: number; pattern: Pattern }
  | { t: 'error'; code: ErrorCode; message: string }

/** Wins needed to take a best-of-N match outright. */
export function winsNeeded(bestOf: number): number {
  return Math.floor(bestOf / 2) + 1
}

/** Defensive parse of an untrusted client message. Returns null if malformed. */
export function parseClientMessage(raw: string): ClientMessage | null {
  if (raw.length > LIMITS.messageBytes) return null
  let m: Record<string, unknown>
  try {
    m = JSON.parse(raw)
  } catch {
    return null
  }
  if (!m || typeof m !== 'object') return null
  switch (m.t) {
    case 'hello':
      return typeof m.v === 'number' && typeof m.playerId === 'string' && m.playerId.length >= 8 && m.playerId.length <= 64 &&
        typeof m.name === 'string' && typeof m.create === 'boolean'
        ? { t: 'hello', v: m.v, playerId: m.playerId, name: m.name, create: m.create }
        : null
    case 'setName':
      return typeof m.name === 'string' ? { t: 'setName', name: m.name } : null
    case 'configure': {
      const s = m.settings as Record<string, unknown> | undefined
      if (!s || typeof s !== 'object') return null
      const settings: Partial<LobbySettings> = {}
      if ('bestOf' in s) {
        if (!BEST_OF.includes(s.bestOf as BestOf)) return null
        settings.bestOf = s.bestOf as BestOf
      }
      if ('maxGuesses' in s) {
        const n = s.maxGuesses
        if (typeof n !== 'number' || !Number.isInteger(n) || n < MAX_GUESSES_RANGE[0] || n > MAX_GUESSES_RANGE[1]) return null
        settings.maxGuesses = n
      }
      if ('wordLength' in s) {
        if (!(WORD_LENGTHS as readonly unknown[]).includes(s.wordLength)) return null
        settings.wordLength = s.wordLength as number
      }
      return { t: 'configure', settings }
    }
    case 'ready':
      return typeof m.ready === 'boolean' ? { t: 'ready', ready: m.ready } : null
    case 'guess':
      return typeof m.seq === 'number' && typeof m.word === 'string' && m.word.length <= 32
        ? { t: 'guess', seq: m.seq, word: m.word }
        : null
    case 'forfeit':
      return { t: 'forfeit' }
    case 'leave':
      return { t: 'leave' }
    case 'kick':
      return typeof m.playerId === 'string' && m.playerId.length <= 64 ? { t: 'kick', playerId: m.playerId } : null
    default:
      return null
  }
}
