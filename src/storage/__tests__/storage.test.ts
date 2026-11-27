import { describe, it, expect, beforeEach } from 'vitest'
import { loadGame, saveGame, loadStats } from '../storage'
import { evaluateGuess } from '../../engine/evaluate'

const store = new Map<string, string>()
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as Storage

beforeEach(() => store.clear())

describe('saved game migration', () => {
  it('reads the legacy single-board format', () => {
    const g = evaluateGuess('pulga', 'termo')
    store.set('termo-pt-game', JSON.stringify({ dateKey: '2026-11-26', answer: 'termo', guesses: [g], currentInput: '', status: 'playing' }))
    expect(loadGame('termo-pt-game')).toEqual({ v: 2, dateKey: '2026-11-26', rows: [{ evaluations: [g] }], currentInput: '' })
  })

  it('reads the legacy multi-board format', () => {
    const row = { evaluations: [evaluateGuess('pulga', 'termo'), evaluateGuess('pulga', 'corar')] }
    store.set('termo-pt-game-dueto', JSON.stringify({ dateKey: '2026-11-26', mode: 'dueto', answers: [], guesses: [row], currentInput: '', wordStatuses: [], status: 'playing' }))
    expect(loadGame('termo-pt-game-dueto')?.rows).toEqual([row])
  })

  it('round-trips the current format and ignores garbage', () => {
    saveGame('k', { v: 2, dateKey: '2026-11-26', rows: [], currentInput: 'ab' })
    expect(loadGame('k')?.currentInput).toBe('ab')
    store.set('bad', '{nope')
    expect(loadGame('bad')).toBeNull()
  })

  it('resets a stats distribution of the wrong size', () => {
    store.set('s', JSON.stringify({ gamesPlayed: 1, gamesWon: 1, currentStreak: 1, maxStreak: 1, guessDistribution: [1], lastPlayedDate: '' }))
    expect(loadStats('s', 7).guessDistribution).toHaveLength(7)
  })
})
