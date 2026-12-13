import { describe, it, expect, beforeEach } from 'vitest'
import { startingMode, nextDailyMode, todaysGame } from '../progress'
import { DAILY_MODES, type DailyModeId } from '../modes'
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

const TODAY = '2026-11-28'
const solved = evaluateGuess('termo', 'termo')
const miss = evaluateGuess('pulga', 'termo')

/** Saves a game for `id` today: 'done' solves every board, 'half' has one miss. */
function play(id: DailyModeId, state: 'done' | 'half') {
  const { boards } = DAILY_MODES[id].specFor(TODAY)
  const row = { evaluations: Array(boards).fill(state === 'done' ? solved : miss) }
  store.set(DAILY_MODES[id].gameKey, JSON.stringify({ v: 2, dateKey: TODAY, rows: [row], currentInput: '' }))
}

beforeEach(() => store.clear())

describe('startingMode', () => {
  it('starts a new day (or a first visit) on Termo', () => {
    expect(startingMode(null, TODAY)).toBe('termo')
    play('quarteto', 'half')
    expect(startingMode({ mode: 'quarteto', dateKey: '2026-11-27' }, TODAY)).toBe('termo')
  })

  it('returns to an unfinished mode on the same day', () => {
    play('termo', 'done')
    play('dueto', 'half')
    expect(startingMode({ mode: 'dueto', dateKey: TODAY }, TODAY)).toBe('dueto')
  })

  it('moves past a finished mode to the first unfinished one', () => {
    play('termo', 'done')
    play('dueto', 'done')
    expect(startingMode({ mode: 'dueto', dateKey: TODAY }, TODAY)).toBe('quarteto')
  })

  it('stays on the last mode once everything is finished', () => {
    for (const m of ['termo', 'dueto', 'quarteto', 'sortido'] as const) play(m, 'done')
    expect(startingMode({ mode: 'dueto', dateKey: TODAY }, TODAY)).toBe('dueto')
  })
})

describe('nextDailyMode', () => {
  it('points to the next unfinished mode, wrapping around', () => {
    expect(nextDailyMode('termo', TODAY)).toBe('dueto')
    play('dueto', 'done')
    expect(nextDailyMode('termo', TODAY)).toBe('quarteto')
    expect(nextDailyMode('quarteto', TODAY)).toBe('sortido')
    expect(nextDailyMode('sortido', TODAY)).toBe('termo')
  })

  it('counts a game in progress as unfinished', () => {
    play('dueto', 'half')
    expect(nextDailyMode('termo', TODAY)).toBe('dueto')
  })

  it('returns null when everything else is finished', () => {
    play('termo', 'done')
    play('dueto', 'done')
    play('sortido', 'done')
    expect(nextDailyMode('quarteto', TODAY)).toBeNull()
  })
})

describe('todaysGame', () => {
  it("ignores a save made with another shape than today's", () => {
    play('sortido', 'half')
    const saved = JSON.parse(store.get(DAILY_MODES.sortido.gameKey)!)
    store.set(DAILY_MODES.sortido.gameKey, JSON.stringify({ ...saved, spec: DAILY_MODES.sortido.specFor(TODAY) }))
    expect(todaysGame('sortido', TODAY)).not.toBeNull()
    store.set(DAILY_MODES.sortido.gameKey, JSON.stringify({ ...saved, spec: { boards: 9, wordLength: 9, maxGuesses: 9 } }))
    expect(todaysGame('sortido', TODAY)).toBeNull()
  })
})
