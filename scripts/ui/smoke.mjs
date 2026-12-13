// Screenshot pass over the main UI states. Output: ui-shots/<viewport>-<theme>-<state>.png
//
//   npm run shots                              # everything
//   npm run shots -- --only=daily              # or versus
//   npm run shots -- --viewports=small,desktop --themes=dark
//
// Daily modes need `npm run dev`; versus also needs the worker (`npm run dev` in worker/).
import {
  BASE,
  OUT,
  WORKER_URL,
  launch,
  wait,
  requireServer,
  serverUp,
  openPage,
  shot,
  guess,
  switchMode,
  todaysAnswers,
  validWords,
  solveVersus,
  lobbyCode,
  joinByLink,
  REVEAL_MS,
  SEL,
} from './harness.mjs'

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v = ''] = a.replace(/^--/, '').split('=')
    return [k, v]
  }),
)
const list = (v, fallback) => (v ? v.split(',') : fallback)
const viewports = list(args.viewports, ['mobile', 'desktop'])
const themes = list(args.themes, ['light', 'dark'])
const only = args.only

await requireServer()
const browser = await launch()
let count = 0
const snap = async (page, name) => {
  await shot(page, name)
  count++
}

async function daily(viewport, theme) {
  const { context, page } = await openPage(browser, { viewport, theme })
  const at = (state) => `${viewport}-${theme}-${state}`
  await page.goto(BASE)
  await wait(600)

  // Termo: fresh, menus and modals, feedback, mid-game, win
  await snap(page, at('termo-fresh'))
  await page.click('.mode-btn')
  await wait(300)
  await snap(page, at('mode-menu'))
  await page.click('.mode-btn')
  await wait(200)
  for (const [label, name] of [['Ajuda', 'help'], ['Sobre', 'about']]) {
    await page.click(`[aria-label="${label}"]`)
    await wait(350)
    await snap(page, at(name))
    await page.keyboard.press('Escape')
    await wait(300)
  }
  await guess(page, 'xxxxx')
  await wait(150)
  await snap(page, at('termo-invalid'))
  for (let i = 0; i < 5; i++) await page.keyboard.press('Backspace')

  const [answer] = await todaysAnswers(page, 'termo')
  const wrong = await validWords(page, 10, [answer])
  await guess(page, wrong[0])
  await wait(REVEAL_MS)
  await snap(page, at('termo-mid'))
  await guess(page, answer)
  await wait(REVEAL_MS + 400)
  await snap(page, at('termo-won'))
  await page.waitForSelector('.modal', { timeout: 6000 })
  await wait(300)
  await snap(page, at('termo-won-stats'))
  await page.keyboard.press('Escape')
  await wait(300)

  // Dueto: fresh, then a loss
  await switchMode(page, 'dueto')
  await snap(page, at('dueto-fresh'))
  const duetoAnswers = await todaysAnswers(page, 'dueto')
  const misses = await validWords(page, 7, duetoAnswers)
  for (const w of misses) {
    await guess(page, w)
    await wait(REVEAL_MS)
  }
  await snap(page, at('dueto-lost'))
  await page.waitForSelector('.modal', { timeout: 6000 })
  await wait(300)
  await snap(page, at('dueto-lost-stats'))
  await page.keyboard.press('Escape')

  // Quarteto: mid-game
  await switchMode(page, 'quarteto')
  await guess(page, wrong[1])
  await wait(REVEAL_MS)
  await snap(page, at('quarteto-mid'))

  // Sortido: today's shape (toast on first open), its help, mid-game, then a win
  await switchMode(page, 'sortido')
  await wait(300)
  await snap(page, at('sortido-fresh'))
  await page.click('[aria-label="Ajuda"]')
  await wait(350)
  await snap(page, at('sortido-help'))
  await page.keyboard.press('Escape')
  await wait(300)
  const sortidoAnswers = await todaysAnswers(page, 'sortido')
  const [sortidoMiss] = await validWords(page, 1, sortidoAnswers, sortidoAnswers[0].length)
  await guess(page, sortidoMiss)
  await wait(REVEAL_MS)
  await snap(page, at('sortido-mid'))
  for (const w of sortidoAnswers) {
    await guess(page, w)
    await wait(REVEAL_MS)
  }
  await wait(400)
  await page.waitForSelector('.modal', { timeout: 6000 })
  await wait(300)
  await snap(page, at('sortido-won-stats'))
  await page.keyboard.press('Escape')

  await context.close()
}

async function versus() {
  if (!(await serverUp(WORKER_URL))) {
    console.log(`Skipping versus: no worker at ${WORKER_URL} (run \`npm run dev\` in worker/).`)
    return
  }
  const host = await openPage(browser, {
    viewport: 'mobile',
    theme: 'dark',
    label: 'host',
    storage: { 'termo-pt-player': { playerId: 'smoke-host-0000001', name: 'Ana' } },
  })
  const guest = await openPage(browser, {
    viewport: 'desktop',
    theme: 'light',
    label: 'guest',
    storage: { 'termo-pt-player': { playerId: 'smoke-guest-000001', name: 'Bruno' } },
  })
  const H = host.page
  const G = guest.page

  await H.goto(BASE)
  await wait(600)
  await switchMode(H, 'versus')
  await snap(H, 'versus-menu')
  await H.click('button:has-text("Criar sala")')
  await H.waitForSelector(SEL.lobby, { timeout: 10_000 })
  await wait(300)
  await joinByLink(G, lobbyCode(H))
  await snap(H, 'versus-lobby-host')
  await snap(G, 'versus-lobby-guest')

  await H.click('.actions .btn--primary')
  await G.click('.actions .btn--primary')
  await wait(800)
  await snap(H, 'versus-countdown')
  await wait(3000)

  await guess(G, 'pulga')
  await guess(H, 'pulga')
  await wait(REVEAL_MS)
  await snap(H, 'versus-round-host')
  await snap(G, 'versus-round-guest')

  for (let i = 0; i < 8 && !(await H.$(SEL.results)); i++) {
    const word = await solveVersus(H)
    if (!word) break
    await guess(H, word)
    await wait(REVEAL_MS + 1500)
  }
  await wait(500)
  await snap(H, 'versus-results-host')
  await snap(G, 'versus-results-guest')

  await host.context.close()
  await guest.context.close()
}

try {
  if (only !== 'versus') for (const v of viewports) for (const t of themes) await daily(v, t)
  if (only !== 'daily') await versus()
} finally {
  await browser.close()
}
console.log(`${count} screenshots in ${OUT}`)
