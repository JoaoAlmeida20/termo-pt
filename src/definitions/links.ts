import { wiktionaryPage } from './wiktionary'

export interface DictionaryLink {
  name: string
  url: string
}

/** Dictionaries offered under every definition, Wiktionary (the in-page source) first. */
export function dictionaryLinks(word: string): DictionaryLink[] {
  const w = encodeURIComponent(word.toLowerCase())
  return [
    { name: 'Wikcionário', url: wiktionaryPage(word.toLowerCase()) },
    { name: 'Priberam', url: `https://dicionario.priberam.org/${w}` },
    { name: 'Infopédia', url: `https://www.infopedia.pt/dicionarios/lingua-portuguesa/${w}` },
  ]
}
