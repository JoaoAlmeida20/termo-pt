import { toast } from '../composables/useToast'
import type { GameSession, SubmitOutcome } from './useGameSession'

const CONNECTION_ISSUES = ['disconnected', 'timeout', 'error']

/** Submits the current word and explains a refusal with a toast. */
export async function submitWithFeedback(game: GameSession): Promise<SubmitOutcome> {
  const outcome = await game.submit()
  if (outcome === 'incomplete') toast('Faltam letras')
  else if (outcome === 'invalid') toast('Palavra inválida')
  else if (outcome === 'rejected' && CONNECTION_ISSUES.includes(game.lastRejection())) toast('Sem ligação')
  return outcome
}

const PRAISE = ['Génio!', 'Magnífico!', 'Impressionante!', 'Excelente!', 'Muito bem!', 'Boa!', 'Ufa!']

/** Toast text for a win after `guesses` tries out of `maxGuesses` (last try → 'Ufa!'). */
export function praise(guesses: number, maxGuesses: number): string {
  if (guesses >= maxGuesses) return PRAISE[PRAISE.length - 1]
  return PRAISE[Math.min(guesses - 1, PRAISE.length - 2)]
}
