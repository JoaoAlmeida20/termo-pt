import type { EvaluatedGuess, GameSpec, GameStatus, Row } from './types'
import { isSolved } from './evaluate'

/** Matches the classic modes: 1 board → 6, 2 → 7, 4 → 9. */
export function defaultMaxGuesses(boards: number): number {
  return boards + 5
}

/** Index of the row that solved this board, or -1. */
export function solvedAt(rows: Row[], board: number): number {
  return rows.findIndex((r) => r.evaluations[board] && isSolved(r.evaluations[board]))
}

export function gameStatus(spec: GameSpec, rows: Row[]): GameStatus {
  let allSolved = true
  for (let b = 0; b < spec.boards; b++) {
    if (solvedAt(rows, b) === -1) {
      allSolved = false
      break
    }
  }
  if (allSolved) return 'won'
  if (rows.length >= spec.maxGuesses) return 'lost'
  return 'playing'
}

/** Per-board status. Unsolved boards become 'lost' once the game is lost. */
export function boardStatuses(spec: GameSpec, rows: Row[]): GameStatus[] {
  const overall = gameStatus(spec, rows)
  const result: GameStatus[] = []
  for (let b = 0; b < spec.boards; b++) {
    if (solvedAt(rows, b) !== -1) result.push('won')
    else result.push(overall === 'lost' ? 'lost' : 'playing')
  }
  return result
}

/** Guesses shown on one board: everything up to (and including) the solving row. */
export function boardGuesses(rows: Row[], board: number): EvaluatedGuess[] {
  const all = rows.map((r) => r.evaluations[board])
  const at = solvedAt(rows, board)
  return at === -1 ? all : all.slice(0, at + 1)
}

const EMOJI = { correct: '\u{1f7e9}', present: '\u{1f7e8}', absent: '⬛' } as const

export function emojiGrid(rows: Row[]): string {
  return rows
    .map((r) => r.evaluations.map((ev) => ev.letters.map((l) => EMOJI[l.state]).join('')).join(' '))
    .join('\n')
}
