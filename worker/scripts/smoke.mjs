// End-to-end smoke test against a running server (default: `npm run dev`).
//   node scripts/smoke.mjs [ws://127.0.0.1:8787]
// Plays a full 1v1: create, join, ready, countdown, guesses, win. Requires Node 22+.
const base = process.argv[2] ?? 'ws://127.0.0.1:8787'
const code = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')

function client(name) {
  const ws = new WebSocket(`${base}/lobby/${code}`)
  const inbox = []
  const waiters = []
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data)
    inbox.push(msg)
    for (const w of [...waiters]) if (w.pred(msg)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(msg) }
  })
  const opened = new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j) })
  return {
    name, ws, inbox, opened,
    send: (m) => ws.send(JSON.stringify(m)),
    wait(pred, ms = 5000) {
      const hit = inbox.find(pred)
      if (hit) { inbox.splice(inbox.indexOf(hit), 1); return Promise.resolve(hit) }
      return new Promise((resolve, reject) => {
        const w = { pred, resolve }
        waiters.push(w)
        setTimeout(() => reject(new Error(`${name}: timed out waiting`)), ms)
      })
    },
  }
}

const ok = (cond, label) => { if (!cond) throw new Error('FAIL: ' + label); console.log('ok -', label) }
const snap = (phase) => (m) => m.t === 'snapshot' && m.state.phase === phase

const a = client('alice'), b = client('bob')
await Promise.all([a.opened, b.opened])
a.send({ t: 'hello', v: 1, playerId: 'alice-0000', name: 'Alice', create: true })
await a.wait(snap('lobby'))
b.send({ t: 'hello', v: 1, playerId: 'bob-00000', name: 'Bob', create: true })
ok((await b.wait((m) => m.t === 'error')).code === 'code-taken', 'create on a taken code is refused')

const b2 = client('bob2')
await b2.opened
b2.send({ t: 'hello', v: 1, playerId: 'bob-00000', name: 'Bob', create: false })
const lobbySnap = await b2.wait((m) => m.t === 'snapshot' && m.state.players.length === 2)
ok(lobbySnap.state.players[0].isHost, 'first player is host')

a.send({ t: 'configure', settings: { bestOf: 3 } })
await b2.wait((m) => m.t === 'snapshot' && m.state.settings.bestOf === 3)
ok(true, 'host configured best of 3')

a.send({ t: 'ready', ready: true })
b2.send({ t: 'ready', ready: true })
const cd = await a.wait(snap('countdown'))
ok(cd.state.countdownEndsInMs > 2000, 'countdown started')
await a.wait(snap('playing'), 6000)
ok(true, 'round started after countdown (alarm fired)')

a.send({ t: 'guess', seq: 1, word: 'xxxxx' })
ok((await a.wait((m) => m.t === 'guessResult')).reason === 'invalid', 'unknown word rejected')
a.send({ t: 'guess', seq: 2, word: 'pulga' })
const res = await a.wait((m) => m.t === 'guessResult' && m.seq === 2)
ok(res.ok && res.row.letters[0].letter === 'p', 'guesser gets letters')
const prog = await b2.wait((m) => m.t === 'progress')
ok(/^[CPA]{5}$/.test(prog.pattern) && !JSON.stringify(prog).includes('pulga'), 'opponent gets colors only')

b2.send({ t: 'forfeit' })
a.send({ t: 'forfeit' })
const over = await a.wait(snap('roundOver'))
ok(over.state.lastRound.winner === null && over.state.lastRound.answer.length === 5, 'double forfeit = draw, answer revealed')

// Reconnect: bob drops and comes back with the same id
b2.ws.close()
await a.wait((m) => m.t === 'snapshot' && m.state.players.some((p) => p.id === 'bob-00000' && !p.connected))
const b3 = client('bob3')
await b3.opened
b3.send({ t: 'hello', v: 1, playerId: 'bob-00000', name: 'Bob', create: false })
const back = await b3.wait((m) => m.t === 'snapshot')
ok(back.state.phase === 'roundOver' && back.state.players.length === 2, 'reconnect restores the lobby')

a.send({ t: 'leave' })
b3.send({ t: 'leave' })
await new Promise((r) => setTimeout(r, 300))
const c = client('carol')
await c.opened
c.send({ t: 'hello', v: 1, playerId: 'carol-000', name: 'Carol', create: false })
ok((await c.wait((m) => m.t === 'error')).code === 'not-found', 'empty lobby is wiped')
console.log(`\nall good (lobby ${code})`)
process.exit(0)
