// Visual checks for termo-pt: drives the running dev app in a headless browser
// and saves screenshots. Building blocks for smoke.mjs and for one-off scenario
// scripts (import from here). Needs `npm run dev` (and `npm run dev` in worker/
// for versus) running. See AGENTS.md.
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

export const BASE = process.env.BASE_URL ?? 'http://localhost:5173/termo-pt/'
export const WORKER_URL = process.env.WORKER_URL ?? 'http://localhost:8787/'
export const OUT = process.env.SHOTS_DIR ?? path.resolve(fileURLToPath(new URL('../../ui-shots/', import.meta.url)))

export const VIEWPORTS = {
  small: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
}

/** Uses an installed browser (no download): Edge, then Chrome, then Playwright's own if present. */
export async function launch() {
  const channels = process.env.PW_CHANNEL ? [process.env.PW_CHANNEL] : ['msedge', 'chrome', undefined]
  let lastError
  for (const channel of channels) {
    try {
      return await chromium.launch({ channel, headless: true })
    } catch (e) {
      lastError = e
    }
  }
  throw new Error(`No usable browser (tried ${channels.join(', ')}). Set PW_CHANNEL. ${lastError?.message ?? ''}`)
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/** Fails fast with a useful message when the dev server isn't up. */
export async function requireServer(url = BASE, hint = 'start it with `npm run dev`') {
  try {
    await fetch(url)
  } catch {
    throw new Error(`Nothing at ${url}: ${hint}.`)
  }
}

export async function serverUp(url) {
  try {
    await fetch(url)
    return true
  } catch {
    return false
  }
}

/**
 * A fresh browser context (own localStorage) for one "user".
 * `storage` is written to localStorage before the app loads, once per context.
 * Console errors and page exceptions are printed with `label`.
 */
export async function openPage(browser, { viewport = 'mobile', theme = 'light', storage = {}, label = viewport } = {}) {
  const context = await browser.newContext({ ...VIEWPORTS[viewport], permissions: ['clipboard-read', 'clipboard-write'] })
  await context.addInitScript(
    ([theme, storage]) => {
      if (sessionStorage.getItem('__seeded')) return
      localStorage.setItem('termo-pt-theme', theme)
      for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
      sessionStorage.setItem('__seeded', '1')
    },
    [theme, storage],
  )
  const page = await context.newPage()
  page.on('pageerror', (e) => console.log(`[${label}] page error: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && console.log(`[${label}] console error: ${m.text().slice(0, 300)}`))
  return { context, page }
}

/** Saves `<OUT>/<name>.png` and returns the path. */
export async function shot(page, name, options = {}) {
  mkdirSync(OUT, { recursive: true })
  const file = path.join(OUT, `${name}.png`)
  await page.screenshot({ path: file, ...options })
  return file
}

/** Types a word on the physical keyboard and submits it. */
export async function guess(page, word) {
  await page.keyboard.type(word)
  await page.keyboard.press('Enter')
}

/** Picks a mode from the title dropdown. */
export async function switchMode(page, mode) {
  await page.click('.mode-btn')
  await wait(250)
  await page.click(`.dropdown-item:has-text("${mode.toUpperCase()}")`)
  await wait(400)
}

/** Time for a submitted row to finish flipping (any length: long rows flip faster). */
export const REVEAL_MS = 2100

/** Host only: steps the lobby's word length to `n` with the Letras stepper. */
export async function setLobbyLetters(page, n) {
  for (let i = 0; i < 6; i++) {
    const current = Number(await page.textContent('.setting:has-text("Letras") .stepper span'))
    if (current === n) return
    await page.click(`.setting:has-text("Letras") [aria-label="${current < n ? 'Mais' : 'Menos'} letras"]`)
    await wait(250)
  }
}

// Helpers below import the app's own modules from the Vite dev server, so they
// always match the current word lists and seeding.

/** Today's answers for a daily mode, unaccented (ready to type). */
export function todaysAnswers(page, mode) {
  return page.evaluate(async (mode) => {
    const base = new URL(document.baseURI).pathname
    const words = await import(`${base}src/data/words.ts`)
    const seed = await import(`${base}src/engine/seed.ts`)
    const modes = await import(`${base}src/game/modes.ts`)
    const accents = await import(`${base}src/engine/accents.ts`)
    const m = modes.DAILY_MODES[mode]
    const dateKey = seed.getDateKey()
    const spec = m.specFor(dateKey)
    const dict = await words.loadDictionary(spec.wordLength)
    return seed.pickWords(dict.answers, dateKey + m.seedSuffix, spec.boards).map(accents.stripAccents)
  }, mode)
}

/** `count` valid words of `wordLength` letters that aren't in `exclude` (for wrong guesses). */
export function validWords(page, count, exclude = [], wordLength = 5) {
  return page.evaluate(
    async ([count, exclude, wordLength]) => {
      const base = new URL(document.baseURI).pathname
      const words = await import(`${base}src/data/words.ts`)
      const accents = await import(`${base}src/engine/accents.ts`)
      const dict = await words.loadDictionary(wordLength)
      const pool = dict.answers.map(accents.stripAccents).filter((w) => !exclude.includes(w))
      const step = Math.floor(pool.length / count)
      return Array.from({ length: count }, (_, i) => pool[i * step])
    },
    [count, exclude, wordLength],
  )
}

/**
 * Next guess for the player's versus board: the first answer consistent with
 * the colours revealed so far (the real answer only exists on the server).
 */
export function solveVersus(page) {
  return page.evaluate(async () => {
    const base = new URL(document.baseURI).pathname
    const words = await import(`${base}src/data/words.ts`)
    const evaluate = await import(`${base}src/engine/evaluate.ts`)
    const accents = await import(`${base}src/engine/accents.ts`)
    const rows = [...document.querySelectorAll('.versus-boards .tile-row')]
      .map((row) =>
        [...row.querySelectorAll('.tile')].map((t) => ({
          letter: accents.stripAccents(t.textContent.trim().toLowerCase()),
          state: ['correct', 'present', 'absent'].find((s) => t.classList.contains(`tile--${s}`)),
        })),
      )
      .filter((row) => row.length && row.every((t) => t.state))
    // The board's own width gives the lobby's word length.
    const wordLength = document.querySelector('.versus-boards .tile-row')?.querySelectorAll('.tile').length ?? 5
    let candidates = (await words.loadDictionary(wordLength)).answers.map(accents.stripAccents)
    for (const row of rows) {
      const word = row.map((t) => t.letter).join('')
      const pattern = row.map((t) => t.state).join()
      candidates = candidates.filter((c) => evaluate.evaluateGuess(word, c).letters.map((l) => l.state).join() === pattern)
    }
    return candidates[0] ?? null
  })
}

/** Lobby code of a page that's in a versus room (from the ?versus= URL param). */
export function lobbyCode(page) {
  return new URL(page.url()).searchParams.get('versus')
}

/** Versus screens, for waitForSelector / $. */
export const SEL = {
  lobby: '.lobby',
  results: '.results',
}

/** Waits until a versus view has connected (lobby, round, spectating or results). */
export async function waitForVersus(page) {
  await page.waitForSelector('.versus', { timeout: 10_000 })
  await page.waitForFunction(() => !document.querySelector('.versus .spin'), null, { timeout: 10_000 })
}

/** Opens an invite link and joins (also handles builds that ask for a name first). */
export async function joinByLink(page, code) {
  await page.goto(`${BASE}?versus=${code}`)
  await page.waitForSelector('.versus, #vm-name', { timeout: 10_000 })
  if (await page.$('#vm-name')) await page.click('button:has-text("Entrar")')
  await waitForVersus(page)
  await wait(300)
}
