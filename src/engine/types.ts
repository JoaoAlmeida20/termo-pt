// Pure, framework-free types. Everything under src/engine/ must stay free of
// Vue/Vite/DOM imports: it is shared with the versus server (worker/).

export type LetterState = 'correct' | 'present' | 'absent'

export interface EvaluatedLetter {
  letter: string
  unaccented: string
  state: LetterState
}

export interface EvaluatedGuess {
  letters: EvaluatedLetter[]
}

/** One submitted guess, evaluated against every board (one entry per board). */
export interface Row {
  evaluations: EvaluatedGuess[]
}

export type GameStatus = 'playing' | 'won' | 'lost'

/** The shape of a game: how many boards, how long the words, how many tries. */
export interface GameSpec {
  boards: number
  wordLength: number
  maxGuesses: number
}

export interface PlayerStats {
  gamesPlayed: number
  gamesWon: number
  currentStreak: number
  maxStreak: number
  guessDistribution: number[]
  lastPlayedDate: string
}
