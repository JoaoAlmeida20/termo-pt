import type { PlayerStats } from '../engine/types'
import { previousDateKey } from '../engine/seed'

export function defaultStats(maxGuesses: number): PlayerStats {
  return {
    gamesPlayed: 0,
    gamesWon: 0,
    currentStreak: 0,
    maxStreak: 0,
    guessDistribution: new Array(maxGuesses).fill(0),
    lastPlayedDate: '',
  }
}

/** Returns updated stats after finishing the game of `dateKey`. */
export function recordResult(
  stats: PlayerStats,
  won: boolean,
  guessCount: number,
  dateKey: string,
): PlayerStats {
  const next: PlayerStats = { ...stats, guessDistribution: [...stats.guessDistribution] }
  next.gamesPlayed++
  if (won) {
    next.gamesWon++
    // Modes whose tries change daily (Sortido) keep no distribution: an empty array.
    if (guessCount <= next.guessDistribution.length) next.guessDistribution[guessCount - 1]++
    next.currentStreak = stats.lastPlayedDate === previousDateKey(dateKey) ? stats.currentStreak + 1 : 1
    next.maxStreak = Math.max(next.maxStreak, next.currentStreak)
  } else {
    next.currentStreak = 0
  }
  next.lastPlayedDate = dateKey
  return next
}
