import { stripAccents, buildAccentMap } from './accents'

export interface Dictionary {
  wordLength: number
  /** Accented answer words, in list order (order matters for seeded picks). */
  answers: string[]
  /** Is this unaccented, lowercase input an accepted guess? */
  isValid(unaccented: string): boolean
  /** Accented spelling of an accepted guess (falls back to the input). */
  resolveAccent(unaccented: string): string
}

function parseList(raw: string): string[] {
  return raw
    .trim()
    .split('\n')
    .map((w) => w.trim())
    .filter(Boolean)
}

/** Builds a dictionary from the raw text of an answers list and a valid-guesses list. */
export function createDictionary(answersRaw: string, validRaw: string): Dictionary {
  const answers = parseList(answersRaw)
  const valid = parseList(validRaw)
  const accentMap = buildAccentMap(valid)
  const validSet = new Set(valid.map(stripAccents))
  return {
    wordLength: answers[0]?.length ?? 0,
    answers,
    isValid: (w) => validSet.has(w),
    resolveAccent: (w) => accentMap.get(w) ?? w,
  }
}
