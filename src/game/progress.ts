import type { GameStatus } from '../engine/types'
import { gameStatus } from '../engine/game'
import { getDateKey } from '../engine/seed'
import { loadGame, sameSpec, type SavedGame } from '../storage/storage'
import { DAILY_MODES, type DailyModeId } from './modes'

export const DAILY_ORDER: DailyModeId[] = ['termo', 'dueto', 'quarteto', 'sortido']

/**
 * Today's saved game for a mode, if any. A save made with another shape than
 * today's (Sortido after a change to its table) doesn't count.
 */
export function todaysGame(id: DailyModeId, dateKey = getDateKey()): SavedGame | null {
  const mode = DAILY_MODES[id]
  const saved = loadGame(mode.gameKey)
  if (!saved || saved.dateKey !== dateKey) return null
  if (saved.spec && !sameSpec(saved.spec, mode.specFor(dateKey))) return null
  return saved
}

/** Today's state of a daily mode: not started ('new'), in progress, or finished. */
export function dailyStatus(id: DailyModeId, dateKey = getDateKey()): 'new' | GameStatus {
  const saved = todaysGame(id, dateKey)
  if (!saved || saved.rows.length === 0) return 'new'
  return gameStatus(DAILY_MODES[id].specFor(dateKey), saved.rows)
}

export function isDailyDone(id: DailyModeId, dateKey = getDateKey()): boolean {
  const s = dailyStatus(id, dateKey)
  return s === 'won' || s === 'lost'
}

/**
 * Mode to suggest after finishing `current`: the next unfinished one in
 * Termo → Dueto → Quarteto → Sortido order, wrapping around. Null when all are finished.
 */
export function nextDailyMode(current: DailyModeId, dateKey = getDateKey()): DailyModeId | null {
  const i = DAILY_ORDER.indexOf(current)
  for (let step = 1; step < DAILY_ORDER.length; step++) {
    const m = DAILY_ORDER[(i + step) % DAILY_ORDER.length]
    if (!isDailyDone(m, dateKey)) return m
  }
  return null
}

/**
 * Mode to open on load. A new day starts at Termo. On the same day, return to the
 * last mode unless it's finished, then to the first unfinished one (in
 * DAILY_ORDER); with everything finished, stay on the last mode.
 */
export function startingMode(last: { mode: DailyModeId; dateKey: string } | null, dateKey = getDateKey()): DailyModeId {
  if (!last || last.dateKey !== dateKey) return 'termo'
  if (!isDailyDone(last.mode, dateKey)) return last.mode
  return DAILY_ORDER.find((m) => !isDailyDone(m, dateKey)) ?? last.mode
}
