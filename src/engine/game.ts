import type { EvaluatedGuess, GameSpec, GameStatus, Row } from './types'
import { isSolved } from './evaluate'

/** Matches the classic modes: 1 board → 6, 2 → 7, 4 → 9. */
export function defaultMaxGuesses(boards: number): number {
  return boards + 5
}

/**
 * Tries for any shape, relative to the 5-letter classic modes. Longer words take
 * fewer guesses (each one tests more letters, and fewer words share a pattern);
 * shorter ones take more (gato/pato/rato...). A simulated player gave the
 * difference per length; this applies half of it, rounded towards more tries,
 * because people don't recall long words as easily as the simulation does, plus
 * one more try from 7 letters on, where playtesting found people getting stuck.
 */
export function recommendedTries(boards: number, wordLength: number): number {
  return defaultMaxGuesses(boards) + lengthAdjust(wordLength, boards)
}

function lengthAdjust(wordLength: number, boards: number): number {
  if (wordLength <= 3) return 2
  if (wordLength === 4) return 1
  if (wordLength <= 6) return 0
  if (wordLength === 7) return boards === 1 ? 1 : 0
  return 0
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

/** Rows of coloured squares, boards side by side; at most `perLine` boards across (then another block). */
export function emojiGrid(rows: Row[], perLine = Infinity): string {
  const boards = rows[0]?.evaluations.length ?? 0
  const blocks: string[] = []
  for (let first = 0; first < boards; first += Math.min(perLine, boards)) {
    blocks.push(
      rows
        .map((r) =>
          r.evaluations
            .slice(first, first + perLine)
            .map((ev) => ev.letters.map((l) => EMOJI[l.state]).join(''))
            .join(' '),
        )
        .join('\n'),
    )
  }
  return blocks.join('\n\n')
}
