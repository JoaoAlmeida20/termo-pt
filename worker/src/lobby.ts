// Lobby state machine for versus. Pure TypeScript: no Workers APIs, no I/O.
// The Durable Object (index.ts) feeds it messages and the clock, persists
// `state`, and delivers the `effects` it produces. That keeps every rule here
// unit-testable with plain vitest.
//
//            all players ready (≥2)        countdown elapses
//   lobby ─────────────────────────▶ countdown ─────────────▶ playing
//     ▲                                │ un-ready / player leaves   │ first solve → winner
//     │                                ▼                            │ everyone out → draw
//     │                         (back to where it came from)        ▼
//     │        all ready, match not decided ◀────────────────── roundOver
//     │                                                             │ match decided
//     └────── all ready → rematch (scores reset) ◀──────────── matchOver
import type { Dictionary } from '../../src/engine/dictionary'
import type { EvaluatedGuess } from '../../src/engine/types'
import { evaluateGuess, isSolved, toPattern } from '../../src/engine/evaluate'
import { pickWordsWith } from '../../src/engine/seed'
import {
  PROTOCOL_VERSION,
  LIMITS,
  DEFAULT_SETTINGS,
  cleanName,
  winsNeeded,
  type ErrorCode,
  type LobbySettings,
  type LobbyView,
  type Phase,
  type PlayerId,
  type RoundSummary,
  type ServerMessage,
  type GuessRejection,
} from '../../src/versus/protocol'

/** Disconnected members are dropped after this long (unless mid-round). */
export const STALE_MEMBER_MS = 120_000
const RECENT_ANSWERS = 30

export interface Member {
  id: PlayerId
  name: string
  role: 'player' | 'spectator'
  connected: boolean
  disconnectedAt: number | null
  ready: boolean
  wins: number
  joinOrder: number
  inRound: boolean
  rows: EvaluatedGuess[]
  solved: boolean
  out: boolean
}

export interface LobbyState {
  code: string
  phase: Phase
  settings: LobbySettings
  members: Member[]
  round: number
  history: (PlayerId | null)[]
  answer: string | null
  recentAnswers: string[]
  countdownEndsAt: number | null
  /** Phase to return to if the countdown is cancelled. */
  resumePhase: Phase
  roundStartedAt: number | null
  lastRound: RoundSummary | null
  matchWinner: PlayerId | null
  joinCounter: number
}

export type Effect =
  | { kind: 'send'; to: PlayerId; msg: ServerMessage }
  | { kind: 'broadcast'; except?: PlayerId; msg: ServerMessage }
  /** Send every connected member their own snapshot. */
  | { kind: 'snapshots' }

export interface LobbyDeps {
  now(): number
  random(): number
  dictionary(wordLength: number): Dictionary | undefined
}

export function createLobbyState(code: string): LobbyState {
  return {
    code,
    phase: 'lobby',
    settings: { ...DEFAULT_SETTINGS },
    members: [],
    round: 0,
    history: [],
    answer: null,
    recentAnswers: [],
    countdownEndsAt: null,
    resumePhase: 'lobby',
    roundStartedAt: null,
    lastRound: null,
    matchWinner: null,
    joinCounter: 0,
  }
}

export type HelloResult = { ok: true } | { ok: false; code: ErrorCode; message: string }

export class Lobby {
  effects: Effect[] = []

  constructor(
    public state: LobbyState,
    private deps: LobbyDeps,
  ) {}

  /** Takes and clears the pending effects. */
  drain(): Effect[] {
    const out = this.effects
    this.effects = []
    return out
  }

  get isEmpty(): boolean {
    return this.state.members.length === 0
  }

  // ---------------------------------------------------------------- queries

  member(id: PlayerId): Member | undefined {
    return this.state.members.find((m) => m.id === id)
  }

  private players(): Member[] {
    return this.state.members.filter((m) => m.role === 'player')
  }

  private participants(): Member[] {
    return this.state.members.filter((m) => m.inRound)
  }

  hostId(): PlayerId | null {
    const byJoin = [...this.state.members].sort((a, b) => a.joinOrder - b.joinOrder)
    return (byJoin.find((m) => m.connected) ?? byJoin[0])?.id ?? null
  }

  viewFor(id: PlayerId): LobbyView {
    const s = this.state
    const now = this.deps.now()
    const host = this.hostId()
    const me = this.member(id)
    return {
      code: s.code,
      phase: s.phase,
      settings: { ...s.settings },
      players: [...s.members]
        .sort((a, b) => a.joinOrder - b.joinOrder)
        .map((m) => ({
          id: m.id,
          name: m.name,
          role: m.role,
          connected: m.connected,
          ready: m.ready,
          isHost: m.id === host,
          wins: m.wins,
          inRound: m.inRound,
          patterns: m.rows.map(toPattern),
          solved: m.solved,
          out: m.out,
        })),
      round: s.round,
      history: [...s.history],
      countdownEndsInMs: s.phase === 'countdown' && s.countdownEndsAt !== null ? Math.max(0, s.countdownEndsAt - now) : null,
      roundElapsedMs: s.phase === 'playing' && s.roundStartedAt !== null ? Math.max(0, now - s.roundStartedAt) : null,
      lastRound: s.lastRound,
      matchWinner: s.matchWinner,
      yourRows: me?.inRound ? me.rows : [],
    }
  }

  /** Next time `tick` has something to do, or null. */
  nextAlarm(): number | null {
    const s = this.state
    const times: number[] = []
    if (s.phase === 'countdown' && s.countdownEndsAt !== null) times.push(s.countdownEndsAt)
    for (const m of s.members) {
      if (m.connected || m.disconnectedAt === null) continue
      if (s.phase === 'playing' && m.inRound && !m.out) times.push(m.disconnectedAt + LIMITS.disconnectGraceMs)
      times.push(m.disconnectedAt + STALE_MEMBER_MS)
    }
    return times.length ? Math.min(...times) : null
  }

  // ---------------------------------------------------------------- commands

  hello(id: PlayerId, rawName: string, create: boolean, version: number): HelloResult {
    const s = this.state
    if (version !== PROTOCOL_VERSION) {
      return { ok: false, code: 'version', message: 'Versão desatualizada. Recarrega a página.' }
    }
    const name = cleanName(rawName) ?? 'Jogador'
    const existing = this.member(id)
    if (existing) {
      existing.connected = true
      existing.disconnectedAt = null
      existing.name = name
      this.effects.push({ kind: 'snapshots' })
      return { ok: true }
    }
    if (s.members.length === 0 && !create) {
      return { ok: false, code: 'not-found', message: 'Sala não encontrada.' }
    }
    if (s.members.length > 0 && create) {
      return { ok: false, code: 'code-taken', message: 'Código já em uso.' }
    }
    if (s.members.length >= LIMITS.maxPlayers) {
      return { ok: false, code: 'full', message: 'Sala cheia.' }
    }
    if (s.members.length === 0) {
      // Fresh lobby (or one whose members all left): start clean.
      Object.assign(s, createLobbyState(s.code))
    }
    const role = s.phase === 'countdown' || s.phase === 'playing' ? 'spectator' : 'player'
    s.members.push({
      id,
      name,
      role,
      connected: true,
      disconnectedAt: null,
      ready: false,
      wins: 0,
      joinOrder: s.joinCounter++,
      inRound: false,
      rows: [],
      solved: false,
      out: false,
    })
    this.effects.push({ kind: 'snapshots' })
    return { ok: true }
  }

  leave(id: PlayerId) {
    const s = this.state
    const m = this.member(id)
    if (!m) return
    s.members = s.members.filter((x) => x.id !== id)
    if (s.phase === 'countdown' && m.role === 'player') this.cancelCountdown()
    if (s.phase === 'playing') this.checkRoundEnd()
    this.effects.push({ kind: 'snapshots' })
  }

  /** The host removes a member who is offline (e.g. closed the tab for good). */
  kick(id: PlayerId, target: PlayerId) {
    const m = this.member(target)
    if (id !== this.hostId() || target === id || !m || m.connected) return
    this.leave(target)
  }

  disconnect(id: PlayerId) {
    const m = this.member(id)
    if (!m || !m.connected) return
    m.connected = false
    m.disconnectedAt = this.deps.now()
    if (this.state.phase === 'countdown' && m.role === 'player') this.cancelCountdown()
    this.effects.push({ kind: 'snapshots' })
  }

  setName(id: PlayerId, rawName: string) {
    const m = this.member(id)
    const name = cleanName(rawName)
    if (!m || !name) return
    m.name = name
    this.effects.push({ kind: 'snapshots' })
  }

  configure(id: PlayerId, patch: Partial<LobbySettings>) {
    const s = this.state
    if (id !== this.hostId()) return
    if (s.phase !== 'lobby' && s.phase !== 'matchOver') return
    if (patch.wordLength !== undefined && !this.deps.dictionary(patch.wordLength)) return
    s.settings = { ...s.settings, ...patch }
    // Settings changed: everyone confirms again.
    for (const m of s.members) m.ready = false
    this.effects.push({ kind: 'snapshots' })
  }

  setReady(id: PlayerId, ready: boolean) {
    const s = this.state
    const m = this.member(id)
    if (!m || m.role !== 'player') return
    if (s.phase === 'countdown') {
      if (!ready) {
        m.ready = false
        this.cancelCountdown()
        this.effects.push({ kind: 'snapshots' })
      }
      return
    }
    if (s.phase === 'playing') return
    m.ready = ready
    this.maybeStartCountdown()
    this.effects.push({ kind: 'snapshots' })
  }

  guess(id: PlayerId, seq: number, rawWord: string) {
    const s = this.state
    const m = this.member(id)
    const reject = (reason: GuessRejection) =>
      this.effects.push({ kind: 'send', to: id, msg: { t: 'guessResult', seq, ok: false, reason } })

    if (s.phase !== 'playing' || !s.answer) return reject('not-playing')
    if (!m || !m.inRound) return reject('not-in-round')
    if (m.out || m.solved) return reject('no-guesses-left')
    const dict = this.deps.dictionary(s.settings.wordLength)
    const word = rawWord.toLowerCase()
    if (!dict || word.length !== s.settings.wordLength || !dict.isValid(word)) return reject('invalid')

    const row = evaluateGuess(dict.resolveAccent(word), s.answer)
    m.rows.push(row)
    this.effects.push({ kind: 'send', to: id, msg: { t: 'guessResult', seq, ok: true, row } })
    this.effects.push({
      kind: 'broadcast',
      except: id,
      msg: { t: 'progress', playerId: id, rowIndex: m.rows.length - 1, pattern: toPattern(row) },
    })

    if (isSolved(row)) {
      m.solved = true
      this.endRound(id)
    } else if (m.rows.length >= s.settings.maxGuesses) {
      m.out = true
      this.effects.push({ kind: 'snapshots' })
      this.checkRoundEnd()
    }
  }

  forfeit(id: PlayerId) {
    const m = this.member(id)
    if (this.state.phase !== 'playing' || !m?.inRound || m.out || m.solved) return
    m.out = true
    this.effects.push({ kind: 'snapshots' })
    this.checkRoundEnd()
  }

  /** Applies time-based transitions. Call before handling anything and on alarms. */
  tick() {
    const s = this.state
    const now = this.deps.now()
    if (s.phase === 'countdown' && s.countdownEndsAt !== null && now >= s.countdownEndsAt) {
      this.startRound()
    }
    if (s.phase === 'playing') this.checkRoundEnd()
    const stale = s.members.filter(
      (m) =>
        !m.connected &&
        m.disconnectedAt !== null &&
        now - m.disconnectedAt >= STALE_MEMBER_MS &&
        !(s.phase === 'playing' && m.inRound && !m.out),
    )
    for (const m of stale) this.leave(m.id)
  }

  // ---------------------------------------------------------------- transitions

  private maybeStartCountdown() {
    const s = this.state
    if (s.phase !== 'lobby' && s.phase !== 'roundOver' && s.phase !== 'matchOver') return
    const players = this.players().filter((m) => m.connected)
    if (players.length < 2 || !players.every((m) => m.ready)) return
    s.resumePhase = s.phase
    s.phase = 'countdown'
    s.countdownEndsAt = this.deps.now() + LIMITS.countdownMs
  }

  private cancelCountdown() {
    const s = this.state
    s.phase = s.resumePhase
    s.countdownEndsAt = null
  }

  private startRound() {
    const s = this.state
    const dict = this.deps.dictionary(s.settings.wordLength)
    if (!dict) {
      this.cancelCountdown()
      return
    }
    if (s.resumePhase === 'lobby' || s.resumePhase === 'matchOver') {
      s.round = 0
      s.history = []
      s.matchWinner = null
      for (const m of s.members) m.wins = 0
    }
    s.round++
    s.answer = this.pickAnswer(dict)
    s.roundStartedAt = s.countdownEndsAt ?? this.deps.now()
    s.countdownEndsAt = null
    s.lastRound = null
    s.phase = 'playing'
    for (const m of s.members) {
      m.inRound = m.role === 'player' && m.connected
      m.rows = []
      m.solved = false
      m.out = false
      m.ready = false
    }
    this.effects.push({ kind: 'snapshots' })
  }

  private pickAnswer(dict: Dictionary): string {
    const s = this.state
    const recent = new Set(s.recentAnswers)
    let answer = pickWordsWith(dict.answers, this.deps.random, 1)[0]
    for (let i = 0; i < 20 && recent.has(answer); i++) answer = pickWordsWith(dict.answers, this.deps.random, 1)[0]
    s.recentAnswers = [...s.recentAnswers, answer].slice(-RECENT_ANSWERS)
    return answer
  }

  private checkRoundEnd() {
    const s = this.state
    if (s.phase !== 'playing') return
    const now = this.deps.now()
    const stillGuessing = this.participants().filter((m) => !m.out && !m.solved)
    const reachable = stillGuessing.filter(
      (m) => m.connected || (m.disconnectedAt !== null && now - m.disconnectedAt < LIMITS.disconnectGraceMs),
    )
    if (reachable.length === 0) this.endRound(null)
  }

  private endRound(winner: PlayerId | null) {
    const s = this.state
    const now = this.deps.now()
    const participants = this.participants()
    const w = winner ? this.member(winner) : undefined
    if (w) w.wins++
    s.history.push(winner)
    s.lastRound = {
      round: s.round,
      bestOf: s.settings.bestOf,
      maxGuesses: s.settings.maxGuesses,
      wordLength: s.settings.wordLength,
      winner,
      answer: s.answer ?? '',
      timeMs: winner && s.roundStartedAt !== null ? now - s.roundStartedAt : null,
      boards: Object.fromEntries(participants.map((m) => [m.id, m.rows])),
      players: {},
    }
    s.answer = null
    s.roundStartedAt = null

    const needed = winsNeeded(s.settings.bestOf)
    if (w && w.wins >= needed) {
      s.phase = 'matchOver'
      s.matchWinner = w.id
    } else if (s.round >= s.settings.bestOf) {
      s.phase = 'matchOver'
      const top = Math.max(...s.members.map((m) => m.wins))
      const leaders = s.members.filter((m) => m.wins === top)
      s.matchWinner = top > 0 && leaders.length === 1 ? leaders[0].id : null
    } else {
      s.phase = 'roundOver'
    }

    s.lastRound.players = Object.fromEntries(s.members.map((m) => [m.id, { name: m.name, wins: m.wins }]))

    // Between rounds, spectators who joined mid-round become players.
    for (const m of s.members) {
      m.ready = false
      m.role = 'player'
    }
    this.effects.push({ kind: 'snapshots' })
  }
}
