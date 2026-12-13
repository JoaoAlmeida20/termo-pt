import type { GameSpec } from '../engine/types'
import { defaultMaxGuesses } from '../engine/game'

export type DailyModeId = 'termo' | 'dueto' | 'quarteto'
/** 'treino': dev-only playground with any shape and random words (see PracticeGame.vue). */
export type ModeId = DailyModeId | 'versus' | 'treino'

export interface DailyMode {
  id: DailyModeId
  label: string
  shareName: string
  spec: GameSpec
  /** Suffix of the PRNG key (`<dateKey><seedSuffix>`). Never change: it picks the daily words. */
  seedSuffix: string
  /** localStorage keys. Kept identical to the pre-refactor keys so saves/stats carry over. */
  gameKey: string
  statsKey: string
}

function daily(id: DailyModeId, boards: number, gameKey: string, statsKey: string, shareName: string): DailyMode {
  return {
    id,
    label: id.toUpperCase(),
    shareName,
    spec: { boards, wordLength: 5, maxGuesses: defaultMaxGuesses(boards) },
    seedSuffix: `:${id}`,
    gameKey,
    statsKey,
  }
}

export const DAILY_MODES: Record<DailyModeId, DailyMode> = {
  termo: daily('termo', 1, 'termo-pt-game', 'termo-pt-stats', ''),
  dueto: daily('dueto', 2, 'termo-pt-game-dueto', 'termo-pt-stats-dueto', 'Dueto'),
  quarteto: daily('quarteto', 4, 'termo-pt-game-quarteto', 'termo-pt-stats-quarteto', 'Quarteto'),
}

export function isDailyMode(m: unknown): m is DailyModeId {
  return m === 'termo' || m === 'dueto' || m === 'quarteto'
}
