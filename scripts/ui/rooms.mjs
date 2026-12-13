// Versus screens for every room size: lobby, round, a mid-round joiner (or the
// "room full" error at 8), and the round results, on a phone and a desktop.
// Needs `npm run dev` and the worker's `npm run dev`. Writes JPEGs plus a
// manifest.json (id, title, player count, device) to ui-shots/rooms/.
//
//   npm run shots:rooms                  all sizes, 2..8
//   npm run shots:rooms -- --sizes=4,8   just these
//   npm run shots:rooms -- --letters=8   another word length (default 5)
import path from 'node:path'
import { writeFileSync, mkdirSync } from 'node:fs'
import * as H from './harness.mjs'

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1]
const OUT = path.join(H.OUT, 'rooms')
const SIZES = (arg('sizes') ?? '2,3,4,5,6,7,8').split(',').map(Number)
const LETTERS = Number(arg('letters') ?? 5)
await H.requireServer()
await H.requireServer(H.WORKER_URL, 'start it with `npm run dev` in worker/')
mkdirSync(OUT, { recursive: true })
const manifest = []
async function snap(page, id, title, n) {
  const file = `${id}.jpg`
  await page.screenshot({ path: path.join(OUT, file), type: 'jpeg', quality: 80 })
  const vp = page.viewportSize()
  manifest.push({ id, file, title, n, letters: LETTERS, device: vp.width >= 900 ? 'desktop' : 'mobile' })
  console.log('shot', id)
}

const browser = await H.launch()
const NAMES = ['Ana', 'Bernardo Fonseca', 'Carla', 'Duarte Magalhães', 'Eva', 'Francisco Ramos', 'Gui', 'Helena Vasconcel', 'Inês', 'João Pedro Alves']
let idc = 0
async function member(name, viewport = 'mobile', theme = 'light') {
  const id = `rooms-${String(++idc).padStart(4, '0')}-${name.replace(/[^a-z]/gi, '').toLowerCase()}`.slice(0, 40)
  return H.openPage(browser, { viewport, theme, label: name, storage: { 'termo-pt-player': { playerId: id, name } } })
}
const ready = (p) => p.click('.actions .btn--primary')
const W = H.wait

async function botGuesses(host, bots) {
  const words = await H.validWords(host.page, 40, [], LETTERS)
  let k = 0
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < bots.length; i++) if ((i + r) % 3 !== 2) await H.guess(bots[i].page, words[k++ % words.length])
    await W(400)
  }
}

async function solve(page) {
  for (let i = 0; i < 8 && !(await page.$('.results')); i++) {
    const w = await H.solveVersus(page)
    if (!w) break
    await H.guess(page, w)
    await W(H.REVEAL_MS + 1600)
  }
  await W(800)
}

for (const n of SIZES) {
  const G = `p${n}${LETTERS === 5 ? '' : `-l${LETTERS}`}`
  const host = await member('Ana', 'mobile', 'dark')
  await host.page.goto(H.BASE)
  await W(500)
  await H.switchMode(host.page, 'versus')
  await host.page.click('button:has-text("Criar sala")')
  await host.page.waitForSelector('.lobby', { timeout: 10000 })
  const code = H.lobbyCode(host.page)
  const desk = await member('Bernardo Fonseca', 'desktop', 'light')
  await H.joinByLink(desk.page, code)
  const bots = []
  for (const name of NAMES.slice(2, n)) {
    const b = await member(name)
    await H.joinByLink(b.page, code)
    bots.push(b)
  }
  await host.page.click('.segmented button:has-text("MD3")')
  await W(300)
  await H.setLobbyLetters(host.page, LETTERS)
  for (const b of bots.slice(0, Math.ceil(bots.length / 2))) await ready(b.page)
  await W(500)
  await snap(host.page, `${G}-lobby-mobile`, 'Sala (anfitrião)', n)
  await snap(desk.page, `${G}-lobby-desktop`, 'Sala', n)
  for (const p of [host, desk, ...bots.slice(Math.ceil(bots.length / 2))]) await ready(p.page)
  await W(3800)
  await botGuesses(host, [desk, ...bots])
  await W(H.REVEAL_MS)
  await snap(host.page, `${G}-round-mobile`, 'Ronda', n)
  await snap(desk.page, `${G}-round-desktop`, 'Ronda', n)

  // Mid-round joiners spectate (while there's room), or get turned away when it's full.
  const spectators = []
  if (n < 8) {
    const s = await member(NAMES[8], 'mobile', 'light')
    await H.joinByLink(s.page, code)
    spectators.push(s)
    await snap(s.page, `${G}-spectating-mobile`, 'A assistir (entrou a meio)', n)
  }
  if (n < 7) {
    const s = await member(NAMES[9], 'desktop', 'dark')
    await H.joinByLink(s.page, code)
    spectators.push(s)
    await snap(s.page, `${G}-spectating-desktop`, 'A assistir (entrou a meio)', n)
  }
  if (n === 8) {
    const late = await member(NAMES[8], 'mobile', 'light')
    await late.page.goto(`${H.BASE}?versus=${code}`)
    await W(2500)
    await snap(late.page, `${G}-full-mobile`, 'Sala cheia (9.º a tentar entrar)', n)
    await late.context.close()
  }

  await solve(host.page)
  // Some players ready up for the next round, so both states show.
  for (const b of bots.slice(0, Math.floor(bots.length / 2))) await ready(b.page)
  await ready(desk.page)
  await W(600)
  await snap(host.page, `${G}-results-mobile`, 'Resultado da ronda (anfitrião)', n)
  await host.page.evaluate(() => document.querySelector('.results')?.scrollTo(0, 9999))
  await W(200)
  if (await host.page.evaluate(() => { const r = document.querySelector('.results'); return r && r.scrollHeight > r.clientHeight + 4 })) {
    await snap(host.page, `${G}-results-mobile-bottom`, 'Resultado da ronda, fundo', n)
  }
  await snap(desk.page, `${G}-results-desktop`, 'Resultado da ronda', n)

  for (const p of [host, desk, ...bots, ...spectators]) await p.context.close()
}

writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2))
await browser.close()
console.log('done', manifest.length)
