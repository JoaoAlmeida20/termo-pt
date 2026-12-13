import { ref, computed } from 'vue'
import type { GameSpec, Row } from '../engine/types'
import type { Dictionary } from '../engine/dictionary'
import { keyboardStates, isSolved } from '../engine/evaluate'
import { gameStatus, boardStatuses, boardGuesses, solvedAt } from '../engine/game'
import type { Judge, JudgeResult } from './judge'
import { useWordInput } from './useWordInput'

export interface GameSessionOptions {
  spec: GameSpec
  dictionary: Dictionary
  judge: Judge
  initialRows?: Row[]
  initialInput?: string
  /** Extra condition that blocks input, e.g. a versus round that isn't running. */
  locked?: () => boolean
  /** Called after every accepted guess (and on reset), for persistence. */
  onChange?: (rows: Row[], currentInput: string) => void
  /** Called once when the game transitions to won/lost through play. */
  onFinish?: (status: 'won' | 'lost', rows: Row[]) => void
}

export type SubmitOutcome = 'accepted' | 'incomplete' | 'invalid' | 'rejected' | 'blocked'

/** Time between neighbouring tiles' flips: 300ms, quicker for long words so a row never takes longer than 5 letters. */
export function flipStep(wordLength: number): number {
  return wordLength <= 5 ? 300 : Math.round(1200 / (wordLength - 1))
}

/** Duration of the flip animation for a full row, in ms. */
export function flipDuration(wordLength: number): number {
  return (wordLength - 1) * flipStep(wordLength) + 600
}

/**
 * One game of any shape (N boards × word length × max guesses). The answers are
 * hidden behind `judge`, so the same session drives daily games and versus rounds.
 */
export function useGameSession(opts: GameSessionOptions) {
  const { spec, dictionary, judge } = opts

  const rows = ref<Row[]>(opts.initialRows ?? [])
  const pending = ref(false)
  /** Judge's reason for the last 'rejected' submit (e.g. 'disconnected', 'timeout'). */
  let lastRejection = ''
  const shakeRow = ref(false)
  const revealRow = ref(-1)
  const bounceRows = ref<number[]>(Array(spec.boards).fill(-1))

  const status = computed(() => gameStatus(spec, rows.value))
  const statuses = computed(() => boardStatuses(spec, rows.value))
  const boards = computed(() => Array.from({ length: spec.boards }, (_, b) => boardGuesses(rows.value, b)))
  const keyboardState = computed(() => keyboardStates(rows.value, spec.boards))
  const isOver = computed(() => status.value !== 'playing')
  const canEdit = () => !isOver.value && !(opts.locked?.() ?? false)

  const input = useWordInput(spec.wordLength, opts.initialInput ?? '', canEdit)

  function triggerShake() {
    shakeRow.value = true
    setTimeout(() => (shakeRow.value = false), 600)
  }

  async function submit(): Promise<SubmitOutcome> {
    if (!canEdit() || pending.value) return 'blocked'
    if (!input.isComplete.value) {
      triggerShake()
      return 'incomplete'
    }
    const word = input.word.value
    if (!dictionary.isValid(word)) {
      triggerShake()
      return 'invalid'
    }

    pending.value = true
    let result: JudgeResult
    try {
      result = await judge.judge(word)
    } catch {
      result = { ok: false, reason: 'error' }
    } finally {
      pending.value = false
    }
    if (!result.ok) {
      if (result.reason === 'invalid') {
        triggerShake()
        return 'invalid'
      }
      lastRejection = result.reason
      return 'rejected'
    }

    const rowIndex = rows.value.length
    const solvedBefore = Array.from({ length: spec.boards }, (_, b) => solvedAt(rows.value, b) !== -1)
    revealRow.value = rowIndex
    rows.value = [...rows.value, { evaluations: result.evaluations }]
    input.clear()

    result.evaluations.forEach((ev, b) => {
      if (solvedBefore[b] || !isSolved(ev)) return
      setTimeout(() => {
        const next = [...bounceRows.value]
        next[b] = rowIndex
        bounceRows.value = next
      }, flipDuration(spec.wordLength))
    })

    opts.onChange?.(rows.value, '')
    if (status.value !== 'playing') opts.onFinish?.(status.value, rows.value)
    return 'accepted'
  }

  function reset() {
    rows.value = []
    input.clear()
    shakeRow.value = false
    revealRow.value = -1
    bounceRows.value = Array(spec.boards).fill(-1)
    opts.onChange?.([], '')
  }

  return {
    spec,
    rows,
    status,
    boardStatuses: statuses,
    boards,
    keyboardState,
    isOver,
    pending,
    shakeRow,
    revealRow,
    bounceRows,
    letters: input.letters,
    cursor: input.cursor,
    addLetter: input.addLetter,
    removeLetter: input.removeLetter,
    moveCursor: input.moveCursor,
    jumpCursor: input.jumpCursor,
    submit,
    reset,
    lastRejection: () => lastRejection,
  }
}

export type GameSession = ReturnType<typeof useGameSession>
