// Versus server: a Worker that routes /lobby/<CODE> WebSockets to one Durable
// Object per lobby. All game rules live in lobby.ts; this file only does I/O:
// sockets, storage, alarms.
import { DurableObject } from 'cloudflare:workers'
import answersRaw from '../../src/data/answers.txt'
import validRaw from '../../src/data/valid.txt'
import { createDictionary, type Dictionary } from '../../src/engine/dictionary'
import { normalizeCode, parseClientMessage, type ServerMessage, type ErrorCode } from '../../src/versus/protocol'
import { Lobby, createLobbyState, type LobbyState, type Effect } from './lobby'

export interface Env {
  LOBBY: DurableObjectNamespace<LobbyRoom>
  ALLOWED_ORIGINS: string
}

const dictionaries = new Map<number, Dictionary>([[5, createDictionary(answersRaw, validRaw)]])

function isAllowedOrigin(origin: string | null, env: Env): boolean {
  if (!origin) return true // non-browser clients can't be restricted by Origin anyway
  const allowed = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
  if (allowed.includes(origin)) return true
  try {
    const host = new URL(origin).hostname
    return host === 'localhost' || host === '127.0.0.1' || /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(host)
  } catch {
    return false
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/' || url.pathname === '/health') {
      return new Response('termo-pt versus ok\n')
    }
    const match = url.pathname.match(/^\/lobby\/([^/]+)$/)
    const code = match ? normalizeCode(match[1]) : null
    if (!code) return new Response('not found', { status: 404 })
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('expected websocket', { status: 426 })
    }
    if (!isAllowedOrigin(request.headers.get('Origin'), env)) {
      return new Response('origin not allowed', { status: 403 })
    }
    const stub = env.LOBBY.get(env.LOBBY.idFromName(code))
    return stub.fetch(new Request(`https://lobby/${code}`, request))
  },
} satisfies ExportedHandler<Env>

interface Attachment {
  playerId: string | null
}

const CLOSE_CODES: Record<ErrorCode, number> = {
  version: 4000,
  'not-found': 4004,
  'code-taken': 4009,
  full: 4003,
  'bad-request': 4400,
  replaced: 4001,
}

export class LobbyRoom extends DurableObject<Env> {
  private lobby: Lobby | null = null

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // Keep-alive pings are answered without waking the object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    ctx.blockConcurrencyWhile(async () => {
      const state = await ctx.storage.get<LobbyState>('state')
      if (state) this.lobby = this.wrap(state)
    })
  }

  private wrap(state: LobbyState): Lobby {
    return new Lobby(state, {
      now: () => Date.now(),
      random: () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32,
      dictionary: (n) => dictionaries.get(n),
    })
  }

  async fetch(request: Request): Promise<Response> {
    const code = new URL(request.url).pathname.slice(1)
    this.lobby ??= this.wrap(createLobbyState(code))
    const pair = new WebSocketPair()
    const [client, server] = [pair[0], pair[1]]
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ playerId: null } satisfies Attachment)
    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer): Promise<void> {
    const lobby = this.lobby
    if (!lobby || typeof data !== 'string') return
    const msg = parseClientMessage(data)
    if (!msg) {
      this.send(ws, { t: 'error', code: 'bad-request', message: 'Mensagem inválida.' })
      return
    }
    lobby.tick()
    const { playerId } = ws.deserializeAttachment() as Attachment

    if (msg.t === 'hello') {
      if (playerId) return
      const result = lobby.hello(msg.playerId, msg.name, msg.create, msg.v)
      if (!result.ok) {
        this.send(ws, { t: 'error', code: result.code, message: result.message })
        ws.close(CLOSE_CODES[result.code], result.code)
        return
      }
      ws.serializeAttachment({ playerId: msg.playerId } satisfies Attachment)
      // Same player in another tab: the newest connection wins.
      for (const other of this.socketsOf(msg.playerId)) {
        if (other === ws) continue
        other.serializeAttachment({ playerId: null } satisfies Attachment)
        this.send(other, { t: 'error', code: 'replaced', message: 'Ligado noutro separador.' })
        try {
          other.close(CLOSE_CODES.replaced, 'replaced')
        } catch {
          // already closing
        }
      }
    } else if (!playerId) {
      this.send(ws, { t: 'error', code: 'bad-request', message: 'hello primeiro.' })
      return
    } else {
      switch (msg.t) {
        case 'setName':
          lobby.setName(playerId, msg.name)
          break
        case 'configure':
          lobby.configure(playerId, msg.settings)
          break
        case 'ready':
          lobby.setReady(playerId, msg.ready)
          break
        case 'guess':
          lobby.guess(playerId, msg.seq, msg.word)
          break
        case 'forfeit':
          lobby.forfeit(playerId)
          break
        case 'kick':
          lobby.kick(playerId, msg.playerId)
          break
        case 'leave':
          lobby.leave(playerId)
          ws.serializeAttachment({ playerId: null } satisfies Attachment)
          break
      }
    }
    await this.flush()
    if (msg.t === 'leave') ws.close(1000, 'left')
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.onSocketGone(ws)
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.onSocketGone(ws)
  }

  private async onSocketGone(ws: WebSocket) {
    const lobby = this.lobby
    const { playerId } = (ws.deserializeAttachment() ?? { playerId: null }) as Attachment
    if (!lobby || !playerId) return
    if (this.socketsOf(playerId).some((s) => s !== ws)) return
    lobby.tick()
    lobby.disconnect(playerId)
    await this.flush()
  }

  async alarm(): Promise<void> {
    if (!this.lobby) return
    this.lobby.tick()
    await this.flush()
  }

  private socketsOf(playerId: string): WebSocket[] {
    return this.ctx.getWebSockets().filter((s) => (s.deserializeAttachment() as Attachment | null)?.playerId === playerId)
  }

  private send(ws: WebSocket, msg: ServerMessage) {
    try {
      ws.send(JSON.stringify(msg))
    } catch {
      // socket closed between lookup and send
    }
  }

  /** Delivers pending effects, then persists state and schedules the next alarm. */
  private async flush() {
    const lobby = this.lobby
    if (!lobby) return
    const effects: Effect[] = lobby.drain()
    const sockets = this.ctx
      .getWebSockets()
      .map((ws) => ({ ws, id: (ws.deserializeAttachment() as Attachment | null)?.playerId ?? null }))
      .filter((s): s is { ws: WebSocket; id: string } => s.id !== null)

    let snapshots = false
    for (const e of effects) {
      if (e.kind === 'snapshots') snapshots = true
      else if (e.kind === 'send') sockets.filter((s) => s.id === e.to).forEach((s) => this.send(s.ws, e.msg))
      else sockets.filter((s) => s.id !== e.except).forEach((s) => this.send(s.ws, e.msg))
    }
    if (snapshots) {
      for (const s of sockets) {
        if (lobby.member(s.id)) this.send(s.ws, { t: 'snapshot', you: s.id, state: lobby.viewFor(s.id) })
      }
    }

    if (lobby.isEmpty) {
      await this.ctx.storage.deleteAlarm()
      await this.ctx.storage.deleteAll()
      this.lobby = null
      return
    }
    await this.ctx.storage.put('state', lobby.state)
    const next = lobby.nextAlarm()
    if (next === null) await this.ctx.storage.deleteAlarm()
    else await this.ctx.storage.setAlarm(next)
  }
}
