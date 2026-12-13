// Sortido: every day a different shape (words × letters × tries), the same for
// everyone. Like seed.ts, this decides everyone's daily game: changing the table,
// the weights or the order of the random draws changes the shape of every day
// from then on. To change it, add a new edition starting on a future date and
// leave the old ones untouched.
import type { GameSpec } from '../engine/types'
import { recommendedTries } from '../engine/game'
import { seededRandom } from '../engine/seed'

interface Edition {
  /** First day (YYYY-MM-DD) this edition applies to. */
  from: string
  /** Board counts allowed per word length; each length is equally likely. */
  boards: Record<number, number[]>
  /** Tries around recommendedTries: [offset, weight]. */
  tries: [number, number][]
}

export const SORTIDO_EDITIONS: Edition[] = [
  {
    from: '2026-12-01',
    // Up to 4 boards (layout and gameplay). 5 letters skips 1, 2 and 4 boards:
    // those are Termo, Dueto and Quarteto.
    boards: {
      3: [1, 2, 3, 4],
      4: [1, 2, 3, 4],
      5: [3],
      6: [1, 2, 3, 4],
      7: [1, 2, 3, 4],
      8: [1, 2, 3, 4],
    },
    tries: [
      [-1, 20],
      [0, 50],
      [1, 30],
    ],
  },
]

function editionFor(dateKey: string): Edition {
  let edition = SORTIDO_EDITIONS[0]
  for (const e of SORTIDO_EDITIONS) if (e.from <= dateKey) edition = e
  return edition
}

function weighted<T>(random: () => number, options: [T, number][]): T {
  const total = options.reduce((s, [, w]) => s + w, 0)
  let r = random() * total
  for (const [value, w] of options) {
    if ((r -= w) < 0) return value
  }
  return options[options.length - 1][0]
}

/** The day's shape: a word length (uniform), then a board count for it (uniform), then the tries. */
export function sortidoSpec(dateKey: string): GameSpec {
  const edition = editionFor(dateKey)
  const random = seededRandom(`${dateKey}:sortido:spec`)
  const lengths = Object.keys(edition.boards).map(Number)
  const wordLength = lengths[Math.floor(random() * lengths.length)]
  const options = edition.boards[wordLength]
  const boards = options[Math.floor(random() * options.length)]
  const offset = weighted(random, edition.tries)
  return { boards, wordLength, maxGuesses: Math.max(boards + 1, recommendedTries(boards, wordLength) + offset) }
}

/** "3 palavras · 6 letras" */
export function describeShape(spec: GameSpec): string {
  return `${spec.boards} ${spec.boards === 1 ? 'palavra' : 'palavras'} · ${spec.wordLength} letras`
}
