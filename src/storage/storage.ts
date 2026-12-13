import type { PlayerStats, Row, EvaluatedGuess, GameSpec } from '../engine/types'
import { defaultStats } from '../game/stats'
import { isDailyMode, type DailyModeId } from '../game/modes'
import { cleanName } from '../versus/protocol'

const ACTIVE_MODE_KEY = 'termo-pt-mode'
const PLAYER_KEY = 'termo-pt-player'

export interface SavedGame {
  v: 2
  dateKey: string
  rows: Row[]
  currentInput: string
  /** Shape the game was played with (saved since Sortido, whose shape changes daily). */
  spec?: GameSpec
}

function isSpec(s: unknown): s is GameSpec {
  const o = s as Record<string, unknown> | null
  return !!o && typeof o === 'object' && [o.boards, o.wordLength, o.maxGuesses].every((n) => Number.isInteger(n))
}

export function sameSpec(a: GameSpec, b: GameSpec): boolean {
  return a.boards === b.boards && a.wordLength === b.wordLength && a.maxGuesses === b.maxGuesses
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // storage full or blocked: the game still works, it just won't persist
  }
}

/**
 * Reads a saved game, migrating the pre-refactor formats:
 * - termo:  { dateKey, guesses: EvaluatedGuess[], currentInput, ... }
 * - multi:  { dateKey, guesses: { evaluations: EvaluatedGuess[] }[], currentInput, ... }
 */
export function loadGame(key: string): SavedGame | null {
  const data = readJson(key) as Record<string, unknown> | null
  if (!data || typeof data.dateKey !== 'string') return null
  const currentInput = typeof data.currentInput === 'string' ? data.currentInput : ''
  if (data.v === 2 && Array.isArray(data.rows)) {
    const game: SavedGame = { v: 2, dateKey: data.dateKey, rows: data.rows as Row[], currentInput }
    if (isSpec(data.spec)) game.spec = data.spec
    return game
  }
  if (Array.isArray(data.guesses)) {
    const rows: Row[] = (data.guesses as unknown[]).map((g) =>
      g && typeof g === 'object' && 'evaluations' in g
        ? (g as Row)
        : { evaluations: [g as EvaluatedGuess] },
    )
    return { v: 2, dateKey: data.dateKey, rows, currentInput }
  }
  return null
}

export function saveGame(key: string, game: SavedGame): void {
  writeJson(key, game)
}

export function loadStats(key: string, maxGuesses: number): PlayerStats {
  const stats = readJson(key) as PlayerStats | null
  if (!stats || !Array.isArray(stats.guessDistribution)) return defaultStats(maxGuesses)
  if (stats.guessDistribution.length !== maxGuesses) {
    stats.guessDistribution = new Array(maxGuesses).fill(0)
  }
  return stats
}

export function saveStats(key: string, stats: PlayerStats): void {
  writeJson(key, stats)
}

/** Last daily mode played and the day it was played on (older saves had no date). */
export function loadActiveMode(): { mode: DailyModeId; dateKey: string } | null {
  const data = readJson(ACTIVE_MODE_KEY) as { mode?: unknown; dateKey?: unknown } | null
  if (!data || !isDailyMode(data.mode) || typeof data.dateKey !== 'string') return null
  return { mode: data.mode, dateKey: data.dateKey }
}

export function saveActiveMode(mode: DailyModeId, dateKey: string): void {
  writeJson(ACTIVE_MODE_KEY, { mode, dateKey })
}

export interface VersusIdentity {
  playerId: string
  name: string
}

// crypto.randomUUID needs a secure context; getRandomValues also works over plain
// http (e.g. testing from a phone on the LAN).
function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Stable per-browser identity for versus lobbies (used to rejoin after a refresh). */
export function loadVersusIdentity(): VersusIdentity {
  const saved = readJson(PLAYER_KEY) as Partial<VersusIdentity> | null
  const identity: VersusIdentity = {
    playerId: typeof saved?.playerId === 'string' ? saved.playerId : randomId(),
    // Names saved before the length limit shrank are cut to fit. Default: "Jogador 42" (10 characters).
    name: cleanName(saved?.name) ?? `Jogador ${Math.floor(Math.random() * 90 + 10)}`,
  }
  writeJson(PLAYER_KEY, identity)
  return identity
}

export function saveVersusName(name: string): void {
  writeJson(PLAYER_KEY, { ...loadVersusIdentity(), name })
}
