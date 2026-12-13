import { describe, it, expect } from 'vitest'
import { evaluateGuess } from '../evaluate'
import { gameStatus, boardStatuses, boardGuesses, defaultMaxGuesses, recommendedTries, emojiGrid } from '../game'
import type { Row } from '../types'

const answers = ['corar', 'termo']
const row = (word: string): Row => ({ evaluations: answers.map((a) => evaluateGuess(word, a)) })
const spec = { boards: 2, wordLength: 5, maxGuesses: 3 }

describe('game status', () => {
  it('matches the classic modes', () => {
    expect([1, 2, 4].map(defaultMaxGuesses)).toEqual([6, 7, 9])
  })

  it('recommends tries per shape, equal to the classic modes at 5 letters', () => {
    const table = (len: number) => [1, 2, 3, 4].map((b) => recommendedTries(b, len))
    expect(table(4)).toEqual([7, 8, 9, 10])
    expect(table(5)).toEqual([6, 7, 8, 9])
    expect(table(6)).toEqual([6, 7, 8, 9])
    expect(table(3)).toEqual([8, 9, 10, 11])
    expect(table(7)).toEqual([7, 7, 8, 9])
    expect(table(8)).toEqual([6, 7, 8, 9])
  })

  it('is playing until every board is solved or guesses run out', () => {
    expect(gameStatus(spec, [])).toBe('playing')
    expect(gameStatus(spec, [row('corar')])).toBe('playing')
    expect(boardStatuses(spec, [row('corar')])).toEqual(['won', 'playing'])
    expect(gameStatus(spec, [row('corar'), row('termo')])).toBe('won')
  })

  it('loses unsolved boards when out of guesses', () => {
    const rows = [row('corar'), row('pulga'), row('pulga')]
    expect(gameStatus(spec, rows)).toBe('lost')
    expect(boardStatuses(spec, rows)).toEqual(['won', 'lost'])
  })

  it('shares boards side by side, wrapping into blocks when asked', () => {
    const rows = [row('pulga'), row('corar')]
    expect(emojiGrid(rows).split('\n')).toHaveLength(2)
    const four: Row[] = rows.map((r) => ({ evaluations: [...r.evaluations, ...r.evaluations] }))
    expect(emojiGrid(four)).not.toContain('\n\n')
    const blocks = emojiGrid(four, 2).split('\n\n')
    expect(blocks).toHaveLength(2)
    expect(blocks[0]).toBe(emojiGrid(rows))
  })

  it('stops showing guesses on a board after it was solved', () => {
    const rows = [row('pulga'), row('corar'), row('termo')]
    expect(boardGuesses(rows, 0)).toHaveLength(2)
    expect(boardGuesses(rows, 1)).toHaveLength(3)
  })
})
