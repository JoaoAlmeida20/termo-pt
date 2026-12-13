// Checks the experiment lists against the app's own accent logic, without
// touching the app. Run from the repo root:
//   npx vitest run corpus/experiments/2026-10-16-autostudy/tests
// Covers output/ (5 letters) and every output/len-<n>/ that has been built.
import { describe, it, expect } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { stripAccents, buildAccentMap } from '../../../../src/engine/accents'

const out = resolve(__dirname, '..', 'output')
const sets: [number, string][] = [[5, out]]
for (const d of readdirSync(out)) {
  const m = d.match(/^len-(\d+)$/)
  if (m && existsSync(resolve(out, d, 'words-answer.txt'))) sets.push([Number(m[1]), resolve(out, d)])
}

describe.each(sets)('%i-letter experiment lists vs app logic', (n, dir) => {
  const read = (f: string) => readFileSync(resolve(dir, f), 'utf-8').trim().split('\n').map(w => w.trim())
  const answers = read('words-answer.txt')
  const valid = read('words-valid.txt')
  const validSet = new Set(valid.map(stripAccents))
  const accentMap = buildAccentMap(valid)

  it(`every word has ${n} letters and only Portuguese characters`, () => {
    const word = new RegExp(`^[a-záéíóúâêôãõàüç]{${n}}$`)
    const plain = new RegExp(`^[a-z]{${n}}$`)
    for (const w of [...answers, ...valid]) {
      expect(w, w).toMatch(word)
      expect(stripAccents(w)).toMatch(plain)
    }
  })
  it('every answer is guessable (its unaccented key is valid)', () => {
    const missing = answers.filter(w => !validSet.has(stripAccents(w)))
    expect(missing).toEqual([])
  })
  it('valid list has exactly one spelling per unaccented key (no display ambiguity)', () => {
    expect(accentMap.size).toBe(valid.length)
  })
  it('typing an answer displays the answer itself for almost all answers', () => {
    const shown = answers.filter(w => accentMap.get(stripAccents(w)) !== w)
    // homographs differing only by accent (louca/louça) are the only exceptions;
    // about as many at every length, so small lists (3 letters) get an absolute allowance
    expect(shown.length).toBeLessThan(Math.max(answers.length * 0.02, 10))
  })
  it('no duplicates', () => {
    expect(new Set(answers).size).toBe(answers.length)
    expect(new Set(valid).size).toBe(valid.length)
  })
})
