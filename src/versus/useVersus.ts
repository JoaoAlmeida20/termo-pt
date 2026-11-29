import { ref, shallowRef, computed, onUnmounted } from 'vue'
import type { Judge, JudgeResult } from '../game/judge'
import {
  PROTOCOL_VERSION,
  type ClientMessage,
  type ServerMessage,
  type LobbyView,
  type LobbySettings,
  type ErrorCode,
} from './protocol'

export type ConnectionStatus = 'connecting' | 'open' | 'reconnecting' | 'closed'

/** Errors after which reconnecting is pointless. */
const FATAL: ErrorCode[] = ['version', 'not-found', 'code-taken', 'full', 'replaced']
const PING_MS = 25_000
const GUESS_TIMEOUT_MS = 10_000

export interface VersusOptions {
  serverUrl: string
  code: string
  playerId: string
  name: string
  /** Create the lobby (first connection only; reconnects always join). */
  create: boolean
}

/**
 * Connection to one versus lobby. Keeps the latest server snapshot, applies live
 * opponent progress, reconnects with backoff, and exposes a Judge so a normal
 * game session can submit guesses to the server.
 */
export function useVersus(opts: VersusOptions) {
  const lobby = shallowRef<LobbyView | null>(null)
  const status = ref<ConnectionStatus>('connecting')
  const error = ref<{ code: ErrorCode; message: string } | null>(null)
  /** performance.now() timestamps derived from the latest snapshot (clock-skew free). */
  const countdownEndsAt = ref<number | null>(null)
  const roundStartedAt = ref<number | null>(null)

  let ws: WebSocket | null = null
  let create = opts.create
  let attempts = 0
  let stopped = false
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let pingTimer: ReturnType<typeof setInterval> | null = null
  let seq = 0
  const pending = new Map<number, { resolve: (r: JudgeResult) => void; timer: ReturnType<typeof setTimeout> }>()

  const me = computed(() => lobby.value?.players.find((p) => p.id === opts.playerId) ?? null)

  function send(msg: ClientMessage): boolean {
    if (ws?.readyState !== WebSocket.OPEN) return false
    ws.send(JSON.stringify(msg))
    return true
  }

  function settlePending(result: JudgeResult) {
    for (const [, p] of pending) {
      clearTimeout(p.timer)
      p.resolve(result)
    }
    pending.clear()
  }

  function handle(msg: ServerMessage) {
    switch (msg.t) {
      case 'snapshot': {
        const now = performance.now()
        const s = msg.state
        lobby.value = s
        countdownEndsAt.value = s.countdownEndsInMs !== null ? now + s.countdownEndsInMs : null
        roundStartedAt.value = s.roundElapsedMs !== null ? now - s.roundElapsedMs : null
        create = false
        attempts = 0
        error.value = null
        break
      }
      case 'guessResult': {
        const p = pending.get(msg.seq)
        if (!p) break
        pending.delete(msg.seq)
        clearTimeout(p.timer)
        p.resolve(msg.ok ? { ok: true, evaluations: [msg.row] } : { ok: false, reason: msg.reason })
        break
      }
      case 'progress': {
        // Replace (never mutate) the lobby and the player: `lobby` is a shallowRef
        // and child components receive player objects as props, so an in-place
        // change would keep the same object identity and never re-render them.
        const l = lobby.value
        if (!l) break
        lobby.value = {
          ...l,
          players: l.players.map((p) => {
            if (p.id !== msg.playerId) return p
            const patterns = [...p.patterns]
            patterns[msg.rowIndex] = msg.pattern
            return { ...p, patterns }
          }),
        }
        break
      }
      case 'error':
        error.value = { code: msg.code, message: msg.message }
        if (FATAL.includes(msg.code)) stop()
        break
    }
  }

  function connect() {
    if (stopped) return
    status.value = attempts === 0 && !lobby.value ? 'connecting' : 'reconnecting'
    const socket = new WebSocket(`${opts.serverUrl}/lobby/${opts.code}`)
    ws = socket
    socket.addEventListener('open', () => {
      status.value = 'open'
      send({ t: 'hello', v: PROTOCOL_VERSION, playerId: opts.playerId, name: opts.name, create })
      pingTimer = setInterval(() => socket.readyState === WebSocket.OPEN && socket.send('ping'), PING_MS)
    })
    socket.addEventListener('message', (e) => {
      if (e.data === 'pong') return
      try {
        handle(JSON.parse(e.data as string) as ServerMessage)
      } catch {
        // ignore malformed frames
      }
    })
    socket.addEventListener('close', () => {
      if (pingTimer) clearInterval(pingTimer)
      settlePending({ ok: false, reason: 'disconnected' })
      if (ws !== socket) return
      ws = null
      if (stopped) {
        status.value = 'closed'
        return
      }
      status.value = 'reconnecting'
      const delay = Math.min(8000, 500 * 2 ** attempts++)
      reconnectTimer = setTimeout(connect, delay)
    })
  }

  function stop() {
    stopped = true
    if (reconnectTimer) clearTimeout(reconnectTimer)
    ws?.close()
    status.value = 'closed'
  }

  const judge: Judge = {
    judge(word) {
      const id = ++seq
      return new Promise<JudgeResult>((resolve) => {
        if (!send({ t: 'guess', seq: id, word })) return resolve({ ok: false, reason: 'disconnected' })
        const timer = setTimeout(() => {
          pending.delete(id)
          resolve({ ok: false, reason: 'timeout' })
        }, GUESS_TIMEOUT_MS)
        pending.set(id, { resolve, timer })
      })
    },
  }

  connect()
  onUnmounted(() => {
    // Leaving the view (switching mode, closing the lobby) means leaving the
    // lobby. A page refresh never gets here, so it reconnects as the same player.
    send({ t: 'leave' })
    stop()
  })

  return {
    lobby,
    me,
    status,
    error,
    countdownEndsAt,
    roundStartedAt,
    judge,
    setReady: (ready: boolean) => send({ t: 'ready', ready }),
    configure: (settings: Partial<LobbySettings>) => send({ t: 'configure', settings }),
    setName: (name: string) => send({ t: 'setName', name }),
    forfeit: () => send({ t: 'forfeit' }),
    kick: (playerId: string) => send({ t: 'kick', playerId }),
  }
}

export type VersusConnection = ReturnType<typeof useVersus>
