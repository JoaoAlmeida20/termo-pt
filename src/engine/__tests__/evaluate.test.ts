import { describe, it, expect } from 'vitest'
import { evaluateGuess, keyboardStates, toPattern, fromPattern, isSolved } from '../evaluate'
import { createDictionary } from '../dictionary'

const pattern = (guess: string, answer: string) => toPattern(evaluateGuess(guess, answer))

describe('evaluateGuess', () => {
  it('marks exact, misplaced and absent letters', () => {
    expect(pattern('carro', 'corar')).toBe('CPCPP')
    expect(pattern('termo', 'termo')).toBe('CCCCC')
    expect(pattern('pulga', 'termo')).toBe('AAAAA')
  })

  it('does not over-count duplicate letters', () => {
    // answer has one 'a': only the first misplaced 'a' gets yellow
    expect(pattern('aaxxx', 'xxxxa')).toBe('PACCP')
    expect(pattern('aaxxa', 'xxxxa')).toBe('AACCC')
    // the exact 'a' is claimed first; the other 'a' takes the remaining one
    expect(pattern('ssaao', 'casas')).toBe('PPPCA')
  })

  it('ignores accents when comparing but keeps them for display', () => {
    const ev = evaluateGuess('áudio', 'audio')
    expect(isSolved(ev)).toBe(true)
    expect(ev.letters[0]).toEqual({ letter: 'á', unaccented: 'a', state: 'correct' })
    expect(pattern('roçar', 'rocar')).toBe('CCCCC')
  })
})

describe('patterns', () => {
  it('round-trips through fromPattern', () => {
    expect(toPattern(fromPattern('CPAAC'))).toBe('CPAAC')
    expect(fromPattern('CA').letters[0]).toEqual({ letter: '', unaccented: '', state: 'correct' })
  })
})

describe('keyboardStates', () => {
  it('keeps the best state per letter and per board', () => {
    const rows = [
      { evaluations: [evaluateGuess('carro', 'corar'), evaluateGuess('carro', 'pulga')] },
      { evaluations: [evaluateGuess('termo', 'corar'), evaluateGuess('termo', 'pulga')] },
    ]
    const map = keyboardStates(rows, 2)
    expect(map.get('c')).toEqual(['correct', 'absent'])
    expect(map.get('a')).toEqual(['present', 'present'])
    expect(map.get('o')).toEqual(['present', 'absent'])
    expect(map.has('z')).toBe(false)
  })
})

describe('createDictionary', () => {
  it('validates unaccented input and restores accents', () => {
    const dict = createDictionary('áudio\ncorar\n', 'áudio\ncorar\nroçar\n')
    expect(dict.wordLength).toBe(5)
    expect(dict.answers).toEqual(['áudio', 'corar'])
    expect(dict.isValid('rocar')).toBe(true)
    expect(dict.isValid('xxxxx')).toBe(false)
    expect(dict.resolveAccent('rocar')).toBe('roçar')
  })
})
