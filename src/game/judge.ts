import type { EvaluatedGuess } from '../engine/types'
import type { Dictionary } from '../engine/dictionary'
import { evaluateGuess } from '../engine/evaluate'

export type JudgeResult =
  | { ok: true; evaluations: EvaluatedGuess[] }
  | { ok: false; reason: string }

/**
 * Evaluates a guess against the (possibly hidden) answers. The game session only
 * talks to a Judge, so it never needs to know where the answers live: locally for
 * the daily modes, on the versus server for online play.
 */
export interface Judge {
  /** `word` is the unaccented, lowercase input; it has already passed local validation. */
  judge(word: string): Promise<JudgeResult>
}

export function createLocalJudge(dictionary: Dictionary, answers: string[]): Judge {
  return {
    async judge(word) {
      if (!dictionary.isValid(word)) return { ok: false, reason: 'invalid' }
      const accented = dictionary.resolveAccent(word)
      return { ok: true, evaluations: answers.map((a) => evaluateGuess(accented, a)) }
    },
  }
}
