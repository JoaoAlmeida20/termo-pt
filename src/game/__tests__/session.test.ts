import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useGameSession } from '../useGameSession'
import { createLocalJudge, type Judge } from '../judge'
import { createDictionary } from '../../engine/dictionary'
import { recordResult, defaultStats } from '../stats'

const dict = createDictionary('corar\ntermo\n', 'corar\ntermo\npulga\nroçar\n')

function type(game: ReturnType<typeof useGameSession>, word: string) {
  for (const c of word) game.addLetter(c)
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('useGameSession', () => {
  it('plays a single-board game to a win', async () => {
    const onFinish = vi.fn()
    const game = useGameSession({
      spec: { boards: 1, wordLength: 5, maxGuesses: 6 },
      dictionary: dict,
      judge: createLocalJudge(dict, ['termo']),
      onFinish,
    })
    type(game, 'pulga')
    expect(await game.submit()).toBe('accepted')
    type(game, 'termo')
    expect(await game.submit()).toBe('accepted')
    expect(game.status.value).toBe('won')
    expect(onFinish).toHaveBeenCalledWith('won', game.rows.value)
    vi.runAllTimers()
    expect(game.bounceRows.value).toEqual([1])
    // input is frozen afterwards
    game.addLetter('a')
    expect(game.letters.value.join('')).toBe('')
  })

  it('rejects incomplete and unknown words with a shake', async () => {
    const game = useGameSession({
      spec: { boards: 1, wordLength: 5, maxGuesses: 6 },
      dictionary: dict,
      judge: createLocalJudge(dict, ['termo']),
    })
    type(game, 'ter')
    expect(await game.submit()).toBe('incomplete')
    type(game, 'xx')
    expect(await game.submit()).toBe('invalid')
    expect(game.shakeRow.value).toBe(true)
    expect(game.rows.value).toHaveLength(0)
  })

  it('accepts accented words typed without accents', async () => {
    const game = useGameSession({
      spec: { boards: 2, wordLength: 5, maxGuesses: 7 },
      dictionary: dict,
      judge: createLocalJudge(dict, ['corar', 'termo']),
    })
    type(game, 'rocar')
    await game.submit()
    expect(game.rows.value[0].evaluations).toHaveLength(2)
    expect(game.rows.value[0].evaluations[0].letters[2].letter).toBe('ç')
  })

  it('blocks input while locked and while a remote judge is pending', async () => {
    let locked = true
    let resolve!: (v: Awaited<ReturnType<Judge['judge']>>) => void
    const judge: Judge = { judge: () => new Promise((r) => (resolve = r)) }
    const game = useGameSession({
      spec: { boards: 1, wordLength: 5, maxGuesses: 6 },
      dictionary: dict,
      judge,
      locked: () => locked,
    })
    type(game, 'termo')
    expect(game.letters.value.join('')).toBe('')
    locked = false
    type(game, 'termo')
    const p = game.submit()
    expect(game.pending.value).toBe(true)
    expect(await game.submit()).toBe('blocked')
    resolve({ ok: false, reason: 'not-playing' })
    expect(await p).toBe('rejected')
    expect(game.rows.value).toHaveLength(0)
  })
})

describe('recordResult', () => {
  it('extends a streak only from the previous day', () => {
    let s = defaultStats(6)
    s = recordResult(s, true, 3, '2026-01-01')
    s = recordResult(s, true, 2, '2026-01-02')
    expect(s.currentStreak).toBe(2)
    s = recordResult(s, true, 2, '2026-01-04')
    expect(s.currentStreak).toBe(1)
    expect(s.maxStreak).toBe(2)
    expect(s.guessDistribution).toEqual([0, 2, 1, 0, 0, 0])
    s = recordResult(s, false, 6, '2026-01-05')
    expect(s).toMatchObject({ currentStreak: 0, gamesPlayed: 4, gamesWon: 3 })
  })
})
