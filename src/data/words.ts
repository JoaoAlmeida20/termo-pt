// Browser-side loading of word lists into Dictionaries.
//
// The 5-letter lists are bundled eagerly so the daily game starts synchronously.
// Other lengths are picked up automatically from `answers-<n>.txt` / `valid-<n>.txt`
// in this folder and loaded lazily (Vite emits each as its own chunk).
import answers5 from './answers.txt?raw'
import valid5 from './valid.txt?raw'
import { createDictionary, type Dictionary } from '../engine/dictionary'

const lazyLists = import.meta.glob<string>('./*-*.txt', { query: '?raw', import: 'default' })

const cache = new Map<number, Dictionary>([[5, createDictionary(answers5, valid5)]])

/** The dictionary for a word length, if it is already loaded. */
export function getDictionary(wordLength: number): Dictionary | undefined {
  return cache.get(wordLength)
}

export function availableWordLengths(): number[] {
  const lengths = new Set<number>([5])
  for (const path of Object.keys(lazyLists)) {
    const m = path.match(/answers-(\d+)\.txt$/)
    if (m && lazyLists[`./valid-${m[1]}.txt`]) lengths.add(Number(m[1]))
  }
  return [...lengths].sort((a, b) => a - b)
}

export async function loadDictionary(wordLength: number): Promise<Dictionary> {
  const cached = cache.get(wordLength)
  if (cached) return cached
  const answers = lazyLists[`./answers-${wordLength}.txt`]
  const valid = lazyLists[`./valid-${wordLength}.txt`]
  if (!answers || !valid) throw new Error(`no word lists for length ${wordLength}`)
  const dict = createDictionary(await answers(), await valid())
  cache.set(wordLength, dict)
  return dict
}
