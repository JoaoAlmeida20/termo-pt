import type { EvaluatedGuess, EvaluatedLetter, LetterState, Row } from './types'
import { stripAccents } from './accents'

export function evaluateGuess(
  guessAccented: string,
  answerAccented: string,
): EvaluatedGuess {
  const guess = stripAccents(guessAccented)
  const answer = stripAccents(answerAccented)
  const length = guess.length

  const states: LetterState[] = new Array(length).fill('absent')
  const consumed: boolean[] = new Array(length).fill(false)

  // Pass 1: exact matches
  for (let i = 0; i < length; i++) {
    if (guess[i] === answer[i]) {
      states[i] = 'correct'
      consumed[i] = true
    }
  }

  // Pass 2: present (wrong position)
  for (let i = 0; i < length; i++) {
    if (states[i] === 'correct') continue
    for (let j = 0; j < length; j++) {
      if (!consumed[j] && guess[i] === answer[j]) {
        states[i] = 'present'
        consumed[j] = true
        break
      }
    }
  }

  const letters: EvaluatedLetter[] = []
  for (let i = 0; i < length; i++) {
    letters.push({
      letter: guessAccented[i],
      unaccented: guess[i],
      state: states[i],
    })
  }

  return { letters }
}

export function isSolved(guess: EvaluatedGuess): boolean {
  return guess.letters.every((l) => l.state === 'correct')
}

const PATTERN_CHAR: Record<LetterState, string> = { correct: 'C', present: 'P', absent: 'A' }
const PATTERN_STATE: Record<string, LetterState> = { C: 'correct', P: 'present', A: 'absent' }

/** Letterless encoding of a guess, e.g. "CPAAC". Used to show opponents' progress. */
export function toPattern(guess: EvaluatedGuess): string {
  return guess.letters.map((l) => PATTERN_CHAR[l.state]).join('')
}

/** Inverse of toPattern: an EvaluatedGuess with empty letters. */
export function fromPattern(pattern: string): EvaluatedGuess {
  return {
    letters: [...pattern].map((c) => ({ letter: '', unaccented: '', state: PATTERN_STATE[c] ?? 'absent' })),
  }
}

const PRIORITY: Record<LetterState, number> = { correct: 2, present: 1, absent: 0 }

/**
 * Best known state of every guessed letter, per board. A letter that appeared in
 * any guess gets an entry with one state per board (index = board index).
 */
export function keyboardStates(rows: Row[], boards: number): Map<string, LetterState[]> {
  const map = new Map<string, LetterState[]>()
  for (const row of rows) {
    if (row.evaluations.length === 0) continue
    const letterCount = row.evaluations[0].letters.length
    for (let li = 0; li < letterCount; li++) {
      const unaccented = row.evaluations[0].letters[li].unaccented
      let states = map.get(unaccented)
      if (!states) {
        states = new Array<LetterState>(boards).fill('absent')
        map.set(unaccented, states)
      }
      for (let bi = 0; bi < boards; bi++) {
        const ev = row.evaluations[bi]
        if (!ev) continue
        const state = ev.letters[li].state
        if (PRIORITY[state] > PRIORITY[states[bi]]) states[bi] = state
      }
    }
  }
  return map
}
