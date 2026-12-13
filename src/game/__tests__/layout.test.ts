import { describe, it, expect } from 'vitest'
import { fitBoards } from '../layout'

// Board area on a 360×640 phone: 640 - header 50 - keyboard 160, minus the area's padding.
const PHONE = { width: 360 - 16, height: 640 - 50 - 160 - 8 }

describe('fitBoards', () => {
  it('always fits the box', () => {
    for (const count of [2, 3, 4])
      for (const wordLength of [3, 4, 5, 6, 7, 8])
        for (const maxGuesses of [6, 9, 12]) {
          const f = fitBoards({ count, wordLength, maxGuesses, ...PHONE, maxTile: 52 })
          const boardH = maxGuesses * f.tile + (maxGuesses - 1) * f.gap + 2 * f.pad
          expect(f.gridW, `${count}×${wordLength}×${maxGuesses}`).toBeLessThanOrEqual(PHONE.width)
          expect(f.rows * boardH + (f.rows - 1) * f.rowGap).toBeLessThanOrEqual(PHONE.height)
        }
  })

  it('keeps one row when the tiles are capped anyway (wide screens)', () => {
    const f = fitBoards({ count: 4, wordLength: 5, maxGuesses: 9, width: 1408, height: 627, maxTile: 52 })
    expect(f).toMatchObject({ cols: 4, rows: 1, tile: 52, gap: 4, pad: 10 })
  })

  it('puts short words side by side on phones, and long ones in two rows', () => {
    expect(fitBoards({ count: 3, wordLength: 3, maxGuesses: 10, ...PHONE, maxTile: 52 }).cols).toBe(3)
    expect(fitBoards({ count: 4, wordLength: 7, maxGuesses: 9, ...PHONE, maxTile: 52 }).cols).toBe(2)
  })

  it('never stacks several boards in a single column', () => {
    expect(fitBoards({ count: 2, wordLength: 8, maxGuesses: 20, ...PHONE, maxTile: 62 }).cols).toBe(2)
  })
})
