// Deterministic word picks. The daily modes depend on these being byte-for-byte
// stable: changing hashToSeed/makePrng/pickWords changes everyone's daily word.

function hashToSeed(key: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < key.length; i++) {
    h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0
  }
  return h
}

function makePrng(seed: number): () => number {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let z = Math.imul(s ^ (s >>> 15), 1 | s)
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296
  }
}

/** Picks `count` distinct words from `list`, seeded by `key`. */
export function pickWords(list: string[], key: string, count: number): string[] {
  return pickWordsWith(list, makePrng(hashToSeed(key)), count)
}

/** A [0, 1) random source seeded by `key` (same stream as pickWords uses). */
export function seededRandom(key: string): () => number {
  return makePrng(hashToSeed(key))
}

/** Picks `count` distinct words using any [0, 1) random source. */
export function pickWordsWith(list: string[], random: () => number, count: number): string[] {
  if (count > list.length) throw new Error(`cannot pick ${count} words from ${list.length}`)
  const words: string[] = []
  while (words.length < count) {
    const word = list[Math.floor(random() * list.length)]
    if (!words.includes(word)) words.push(word)
  }
  return words
}

/**
 * Local-time date key (YYYY-MM-DD): the daily word rolls over at the player's
 * local midnight. The words for a given key are the same everywhere; only the
 * moment each player reaches that key depends on their timezone.
 */
export function getDateKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Calendar arithmetic on the key itself (UTC is used only as a timezone-free calendar). */
export function previousDateKey(dateKey: string): string {
  const d = new Date(dateKey + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}
