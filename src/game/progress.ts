import type { GameStatus } from '../engine/types'
import { gameStatus } from '../engine/game'
import { getDateKey } from '../engine/seed'
import { loadGame } from '../storage/storage'
import { DAILY_MODES, type DailyModeId } from './modes'

export const DAILY_ORDER: DailyModeId[] = ['termo', 'dueto', 'quarteto']

/** Today's state of a daily mode: not started ('new'), in progress, or finished. */
export function dailyStatus(id: DailyModeId, dateKey = getDateKey()): 'new' | GameStatus {
  const mode = DAILY_MODES[id]
  const saved = loadGame(mode.gameKey)
  if (!saved || saved.dateKey !== dateKey || saved.rows.length === 0) return 'new'
  return gameStatus(mode.spec, saved.rows)
}

export function isDailyDone(id: DailyModeId, dateKey = getDateKey()): boolean {
  const s = dailyStatus(id, dateKey)
  return s === 'won' || s === 'lost'
}

/**
 * Mode to open on load. A new day starts at Termo. On the same day, return to the
 * last mode unless it's finished, then to the first unfinished one (Termo → Dueto
 * → Quarteto); with everything finished, stay on the last mode.
 */
export function startingMode(last: { mode: DailyModeId; dateKey: string } | null, dateKey = getDateKey()): DailyModeId {
  if (!last || last.dateKey !== dateKey) return 'termo'
  if (!isDailyDone(last.mode, dateKey)) return last.mode
  return DAILY_ORDER.find((m) => !isDailyDone(m, dateKey)) ?? last.mode
}
