import { describe, it, expect } from 'vitest'
import { sortidoSpec, SORTIDO_EDITIONS, describeShape } from '../sortido'
import { recommendedTries } from '../../engine/game'
import { fitBoards } from '../layout'

const days = (from: string, n: number) =>
  Array.from({ length: n }, (_, i) => new Date(Date.parse(from + 'T00:00:00Z') + i * 864e5).toISOString().slice(0, 10))

describe('sortidoSpec', () => {
  // Frozen: if this fails, Sortido's shape changed for every player. Add a new
  // edition from a future date instead (see sortido.ts).
  it('matches the published shapes', () => {
    const fixture: Record<string, string> = {
      '2026-12-14': '3x4/10',
      '2026-12-15': '3x6/8',
      '2026-12-16': '3x4/9',
      '2026-12-17': '3x5/8',
      '2026-12-18': '4x8/9',
      '2026-12-19': '4x4/10',
      '2026-12-20': '3x5/9',
      '2027-01-01': '4x3/10',
      '2027-02-28': '2x6/7',
      '2027-06-15': '2x4/7',
    }
    for (const [day, shape] of Object.entries(fixture)) {
      const s = sortidoSpec(day)
      expect(`${s.boards}x${s.wordLength}/${s.maxGuesses}`, day).toBe(shape)
    }
  })

  it('never repeats a classic mode and stays within the table', () => {
    for (const day of days('2027-01-01', 2000)) {
      const s = sortidoSpec(day)
      expect(s.wordLength === 5 && [1, 2, 4].includes(s.boards), day).toBe(false)
      expect(s.boards).toBeLessThanOrEqual(4)
      expect(s.maxGuesses).toBeGreaterThan(s.boards)
      expect(Math.abs(s.maxGuesses - recommendedTries(s.boards, s.wordLength))).toBeLessThanOrEqual(1)
    }
  })

  it('makes every word length about equally common', () => {
    const counts = new Map<number, number>()
    for (const day of days('2027-01-01', 3000)) {
      const n = sortidoSpec(day).wordLength
      counts.set(n, (counts.get(n) ?? 0) + 1)
    }
    for (const c of counts.values()) expect(c / 3000).toBeGreaterThan(0.12)
  })
})

describe('Sortido shapes on the smallest phone (360×640)', () => {
  // Same numbers as Boards.vue: the area between header (50) and keyboard (160), minus padding.
  const W = 360
  const H = 640
  const area = { width: W - 16, height: H - 50 - 160 - 8 }
  const MIN_TILE = 17

  it(`fit with tiles of ${MIN_TILE}px or more, even with an extra try`, () => {
    for (const edition of SORTIDO_EDITIONS) {
      for (const [len, boardCounts] of Object.entries(edition.boards)) {
        const wordLength = Number(len)
        for (const boards of boardCounts) {
          const maxGuesses = recommendedTries(boards, wordLength) + 1
          // One board: the CSS formula of .boards--single.
          const tile =
            boards === 1
              ? Math.min(62, (W - 60) / wordLength, (0.79 * H - 140) / maxGuesses)
              : fitBoards({ count: boards, wordLength, maxGuesses, ...area, maxTile: 52 }).tile
          expect(tile, `${boards}×${wordLength}×${maxGuesses}`).toBeGreaterThanOrEqual(MIN_TILE)
        }
      }
    }
  })
})

describe('describeShape', () => {
  it('reads naturally', () => {
    expect(describeShape({ boards: 1, wordLength: 6, maxGuesses: 6 })).toBe('1 palavra · 6 letras')
    expect(describeShape({ boards: 3, wordLength: 4, maxGuesses: 9 })).toBe('3 palavras · 4 letras')
  })
})
