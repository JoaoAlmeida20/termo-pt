import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { pickWords, previousDateKey, getDateKey } from '../seed'
import { DAILY_MODES } from '../../game/modes'
import { getDictionary } from '../../data/words'
import fixture from './fixtures/daily-words.json'

// The fixture was generated from the pre-refactor implementation. If it fails,
// the daily words changed for every player.
const answersPath = resolve(__dirname, '../../data/answers.txt')
const listUnchanged = createHash('sha1').update(readFileSync(answersPath)).digest('hex') === fixture.answersSha1

describe('daily word picks', () => {
  it.skipIf(!listUnchanged)('match the legacy picks for every mode', () => {
    const dict = getDictionary(5)!
    for (const [dateKey, expected] of Object.entries(fixture.days)) {
      expect(pickWords(dict.answers, dateKey + DAILY_MODES.termo.seedSuffix, 1), dateKey).toEqual([expected.termo])
      expect(pickWords(dict.answers, dateKey + DAILY_MODES.dueto.seedSuffix, 2), dateKey).toEqual(expected.dueto)
      expect(pickWords(dict.answers, dateKey + DAILY_MODES.quarteto.seedSuffix, 4), dateKey).toEqual(expected.quarteto)
    }
  })

  it('picks distinct words', () => {
    const words = pickWords(['a', 'b', 'c', 'd'], 'k', 4)
    expect(new Set(words).size).toBe(4)
  })
})

describe('date keys', () => {
  it('computes the previous UTC day across month/year boundaries', () => {
    expect(previousDateKey('2026-03-01')).toBe('2026-02-28')
    expect(previousDateKey('2027-01-01')).toBe('2026-12-31')
  })

  it('uses the local date', () => {
    // Constructed from local components, so this holds in any timezone
    expect(getDateKey(new Date(2026, 5, 1, 23, 59))).toBe('2026-06-01')
    expect(getDateKey(new Date(2026, 5, 2, 0, 1))).toBe('2026-06-02')
    expect(getDateKey(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})
