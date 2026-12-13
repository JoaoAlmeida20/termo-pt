import { describe, it, expect, beforeEach } from 'vitest'
import { Lobby, createLobbyState, STALE_MEMBER_MS, type Effect } from '../src/lobby'
import { createDictionary } from '../../src/engine/dictionary'
import { LIMITS, PROTOCOL_VERSION, parseClientMessage, type ServerMessage } from '../../src/versus/protocol'

const dict = createDictionary('termo\n', 'termo\ncorar\npulga\nroçar\n')
let now = 1_000_000
let lobby: Lobby

function make() {
  lobby = new Lobby(createLobbyState('ABCDE'), {
    now: () => now,
    random: () => 0,
    dictionary: (n) => (n === 5 ? dict : undefined),
  })
}

function join(id: string, create = false) {
  return lobby.hello(id, id.toUpperCase(), create, PROTOCOL_VERSION)
}

function sentTo(effects: Effect[], id: string): ServerMessage[] {
  return effects.flatMap((e) =>
    e.kind === 'send' && e.to === id ? [e.msg] : e.kind === 'broadcast' && e.except !== id ? [e.msg] : [],
  )
}

/** Two players in a running round. */
function startDuel() {
  join('alice', true)
  join('bob')
  lobby.setReady('alice', true)
  lobby.setReady('bob', true)
  expect(lobby.state.phase).toBe('countdown')
  now += LIMITS.countdownMs
  lobby.tick()
  expect(lobby.state.phase).toBe('playing')
  lobby.drain()
}

beforeEach(() => {
  now = 1_000_000
  make()
})

describe('joining', () => {
  it('needs create for a new lobby and rejects create on an occupied code', () => {
    expect(join('alice')).toMatchObject({ ok: false, code: 'not-found' })
    expect(join('alice', true)).toEqual({ ok: true })
    expect(join('bob', true)).toMatchObject({ ok: false, code: 'code-taken' })
    expect(join('bob')).toEqual({ ok: true })
  })

  it('rejects an old protocol version', () => {
    expect(lobby.hello('alice', 'A', true, PROTOCOL_VERSION + 1)).toMatchObject({ ok: false, code: 'version' })
  })

  it('makes the first connected member host, and hands it over', () => {
    join('alice', true)
    join('bob')
    expect(lobby.hostId()).toBe('alice')
    lobby.disconnect('alice')
    expect(lobby.hostId()).toBe('bob')
    join('alice')
    expect(lobby.hostId()).toBe('alice')
  })

  it('joins mid-round as a spectator and becomes a player after the round', () => {
    startDuel()
    join('carol')
    expect(lobby.member('carol')?.role).toBe('spectator')
    lobby.guess('alice', 1, 'termo')
    expect(lobby.state.phase).toBe('matchOver')
    expect(lobby.member('carol')?.role).toBe('player')
  })

  it('caps the room at maxPlayers, spectators included', () => {
    startDuel()
    for (let i = 2; i < LIMITS.maxPlayers; i++) expect(join(`spectator${i}`)).toEqual({ ok: true })
    expect(join('late-comer')).toMatchObject({ ok: false, code: 'full' })
    expect(join('alice')).toEqual({ ok: true }) // reconnecting members always get back in
    lobby.guess('alice', 1, 'termo')
    expect(lobby.state.members.every((m) => m.role === 'player')).toBe(true)
  })
})

describe('ready and countdown', () => {
  it('needs at least two ready players', () => {
    join('alice', true)
    lobby.setReady('alice', true)
    expect(lobby.state.phase).toBe('lobby')
  })

  it('cancels the countdown when someone un-readies or leaves', () => {
    join('alice', true)
    join('bob')
    lobby.setReady('alice', true)
    lobby.setReady('bob', true)
    lobby.setReady('bob', false)
    expect(lobby.state.phase).toBe('lobby')
    lobby.setReady('bob', true)
    lobby.leave('bob')
    expect(lobby.state.phase).toBe('lobby')
  })

  it('only lets the host configure, and resets ready', () => {
    join('alice', true)
    join('bob')
    lobby.setReady('bob', true)
    lobby.configure('bob', { bestOf: 3 })
    expect(lobby.state.settings.bestOf).toBe(1)
    lobby.configure('alice', { bestOf: 3, maxGuesses: 8 })
    expect(lobby.state.settings).toMatchObject({ bestOf: 3, maxGuesses: 8 })
    expect(lobby.member('bob')?.ready).toBe(false)
    lobby.configure('alice', { wordLength: 7 })
    expect(lobby.state.settings.wordLength).toBe(5)
  })
})

describe('playing a round', () => {
  it('gives letters to the guesser and only colors to everyone else', () => {
    startDuel()
    lobby.guess('alice', 7, 'pulga')
    const effects = lobby.drain()
    const toAlice = sentTo(effects, 'alice')
    const toBob = sentTo(effects, 'bob')
    expect(toAlice).toEqual([expect.objectContaining({ t: 'guessResult', seq: 7, ok: true })])
    expect(toBob).toEqual([{ t: 'progress', playerId: 'alice', rowIndex: 0, pattern: 'AAAAA' }])
    expect(JSON.stringify(lobby.viewFor('bob'))).not.toContain('termo')
  })

  it('rejects unknown words and guesses outside a round', () => {
    startDuel()
    lobby.guess('alice', 1, 'xxxxx')
    expect(sentTo(lobby.drain(), 'alice')[0]).toMatchObject({ ok: false, reason: 'invalid' })
    join('carol')
    lobby.guess('carol', 1, 'termo')
    expect(sentTo(lobby.drain(), 'carol')[0]).toMatchObject({ ok: false, reason: 'not-in-round' })
  })

  it('accepts a guess that arrives just after the countdown, before the alarm', () => {
    join('alice', true)
    join('bob')
    lobby.setReady('alice', true)
    lobby.setReady('bob', true)
    now += LIMITS.countdownMs + 5
    lobby.tick() // the DO ticks before every message
    lobby.guess('alice', 1, 'pulga')
    expect(lobby.member('alice')?.rows).toHaveLength(1)
  })

  it('ends the round at the first solve and records the time', () => {
    startDuel()
    now += 12_345
    lobby.guess('bob', 1, 'pulga')
    lobby.guess('alice', 1, 'termo')
    expect(lobby.state.lastRound).toMatchObject({ winner: 'alice', answer: 'termo', timeMs: 12_345 })
    expect(lobby.state.lastRound?.boards.bob).toHaveLength(1)
    expect(lobby.state.matchWinner).toBe('alice')
    lobby.guess('bob', 2, 'termo')
    expect(lobby.member('bob')?.wins).toBe(0)
  })

  it('is a draw when everyone runs out of guesses or forfeits', () => {
    startDuel()
    for (let i = 0; i < 6; i++) lobby.guess('alice', i, 'pulga')
    expect(lobby.member('alice')?.out).toBe(true)
    expect(lobby.state.phase).toBe('playing')
    lobby.forfeit('bob')
    expect(lobby.state.phase).toBe('matchOver')
    expect(lobby.state.lastRound?.winner).toBeNull()
    expect(lobby.state.matchWinner).toBeNull()
  })

  it('ends as a draw if every remaining player stays disconnected past the grace period', () => {
    startDuel()
    lobby.forfeit('alice')
    lobby.disconnect('bob')
    lobby.tick()
    expect(lobby.state.phase).toBe('playing')
    expect(lobby.nextAlarm()).toBe(now + LIMITS.disconnectGraceMs)
    now += LIMITS.disconnectGraceMs
    lobby.tick()
    expect(lobby.state.phase).toBe('matchOver')
  })

  it('lets a disconnected player rejoin and see their own rows', () => {
    startDuel()
    lobby.guess('bob', 1, 'pulga')
    lobby.disconnect('bob')
    join('bob')
    expect(lobby.viewFor('bob').yourRows).toHaveLength(1)
    expect(lobby.viewFor('alice').yourRows).toHaveLength(0)
  })
})

describe('best of N', () => {
  it('plays until someone has a majority, then resets on rematch', () => {
    join('alice', true)
    join('bob')
    lobby.configure('alice', { bestOf: 3 })
    const round = (winner: string | null) => {
      lobby.setReady('alice', true)
      lobby.setReady('bob', true)
      now += LIMITS.countdownMs
      lobby.tick()
      if (winner) lobby.guess(winner, 1, 'termo')
      else {
        lobby.forfeit('alice')
        lobby.forfeit('bob')
      }
    }
    round('alice')
    expect(lobby.state.phase).toBe('roundOver')
    round(null)
    expect(lobby.state.phase).toBe('roundOver')
    round('alice')
    expect(lobby.state.phase).toBe('matchOver')
    expect(lobby.state.matchWinner).toBe('alice')
    expect(lobby.state.history).toEqual(['alice', null, 'alice'])

    round('bob')
    expect(lobby.state.round).toBe(1)
    expect(lobby.member('alice')?.wins).toBe(0)
    expect(lobby.member('bob')?.wins).toBe(1)
  })

  it('declares a match draw when tied after N rounds', () => {
    join('alice', true)
    join('bob')
    lobby.configure('alice', { bestOf: 3 })
    for (const w of ['alice', 'bob', null]) {
      lobby.setReady('alice', true)
      lobby.setReady('bob', true)
      now += LIMITS.countdownMs
      lobby.tick()
      if (w) lobby.guess(w, 1, 'termo')
      else {
        lobby.forfeit('alice')
        lobby.forfeit('bob')
      }
    }
    expect(lobby.state.phase).toBe('matchOver')
    expect(lobby.state.matchWinner).toBeNull()
  })
})

describe('housekeeping', () => {
  it('drops members that stay disconnected outside a round', () => {
    join('alice', true)
    join('bob')
    lobby.disconnect('bob')
    expect(lobby.nextAlarm()).toBe(now + STALE_MEMBER_MS)
    now += STALE_MEMBER_MS
    lobby.tick()
    expect(lobby.member('bob')).toBeUndefined()
    lobby.leave('alice')
    expect(lobby.isEmpty).toBe(true)
  })
})

describe('results and kicking', () => {
  it('keeps the winner in the results after they leave', () => {
    startDuel()
    lobby.guess('alice', 1, 'termo')
    lobby.leave('alice')
    expect(lobby.viewFor('bob').lastRound?.players.alice).toEqual({ name: 'ALICE', wins: 1 })
    expect(lobby.viewFor('bob').lastRound?.boards.alice).toHaveLength(1)
  })

  it('keeps the board shape of the round when the settings change afterwards', () => {
    startDuel()
    lobby.guess('alice', 1, 'termo')
    lobby.configure('alice', { maxGuesses: 9 })
    expect(lobby.state.lastRound).toMatchObject({ maxGuesses: 6, wordLength: 5 })
  })

  it('lets only the host remove offline members', () => {
    join('alice', true)
    join('bob')
    join('carol')
    lobby.kick('alice', 'bob') // bob is online
    expect(lobby.member('bob')).toBeDefined()
    lobby.disconnect('bob')
    lobby.kick('carol', 'bob') // carol is not the host
    expect(lobby.member('bob')).toBeDefined()
    lobby.kick('alice', 'bob')
    expect(lobby.member('bob')).toBeUndefined()
  })
})

describe('parseClientMessage', () => {
  it('accepts well-formed messages and rejects junk', () => {
    expect(parseClientMessage('{"t":"ready","ready":true}')).toEqual({ t: 'ready', ready: true })
    expect(parseClientMessage('{"t":"configure","settings":{"bestOf":3}}')).toEqual({ t: 'configure', settings: { bestOf: 3 } })
    expect(parseClientMessage('{"t":"configure","settings":{"bestOf":4}}')).toBeNull()
    expect(parseClientMessage('{"t":"configure","settings":{"maxGuesses":99}}')).toBeNull()
    expect(parseClientMessage('{"t":"configure","settings":{"wordLength":7}}')).toEqual({ t: 'configure', settings: { wordLength: 7 } })
    expect(parseClientMessage('{"t":"configure","settings":{"wordLength":9}}')).toBeNull()
    expect(parseClientMessage('{"t":"configure","settings":{"wordLength":"5"}}')).toBeNull()
    expect(parseClientMessage('{"t":"hello","v":1,"playerId":"x","name":"a","create":false}')).toBeNull()
    expect(parseClientMessage('nope')).toBeNull()
    expect(parseClientMessage('{"t":"guess","seq":1,"word":"' + 'a'.repeat(2000) + '"}')).toBeNull()
  })
})
