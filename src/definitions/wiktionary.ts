// Word definitions from the Portuguese Wiktionary (pt.wiktionary.org), fetched by the
// browser: its API allows any origin, so the static site needs no server for this.
// Content is CC BY-SA 4.0: the modal credits it, as do the README and the about page.

export interface DefinitionEntry {
  /** Part of speech, as the page's heading says it ("Substantivo", "Forma verbal"). */
  pos: string
  /** Grammar note under the heading, if any ("masculino", "feminino"). */
  gram: string
  senses: string[]
}

export interface Definition {
  /** The page's title (after redirects). */
  title: string
  entries: DefinitionEntry[]
  /** Base words a form points to ("andei" → "andar"), to look up next. */
  lemmas: string[]
}

const API = 'https://pt.wiktionary.org/w/api.php'

/** Section headings that hold no definitions. */
const SKIP = /^(etimologia|pronúncia|ver também|ligações externas|anagramas?|referências|tradução|traduções|expressões|sinónimos|sinônimos|antónimos|antônimos|notas|divisão silábica|fontes|galeria|conjugação|declinação|verbetes derivados|termos derivados|cognatos|descendentes)/i

export function wiktionaryPage(word: string): string {
  return `https://pt.wiktionary.org/wiki/${encodeURIComponent(word)}#Portugu%C3%AAs`
}

async function parsePage(word: string, section?: number): Promise<{ title: string; html: string } | null> {
  const params = new URLSearchParams({
    action: 'parse',
    format: 'json',
    formatversion: '2',
    origin: '*',
    redirects: '1',
    prop: 'text',
    disableeditsection: '1',
    disablelimitreport: '1',
    maxage: '86400',
    smaxage: '86400',
    page: word,
  })
  if (section !== undefined) params.set('section', String(section))
  const res = await fetch(`${API}?${params}`)
  if (!res.ok) throw new Error(`Wiktionary ${res.status}`)
  const data = await res.json()
  if (data.error) {
    if (data.error.code === 'missingtitle' || data.error.code === 'nosuchsection') return null
    throw new Error(`Wiktionary ${data.error.code}`)
  }
  return { title: data.parse.title, html: data.parse.text }
}

function clean(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/\s+([,.;:)])/g, '$1').replace(/\(\s+/g, '(').trim()
}

/** The Portuguese section's definitions, from a parsed page's HTML. Null if it has none. */
export function extractDefinition(title: string, html: string): Definition | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const root = doc.querySelector('.mw-parser-output') ?? doc.body
  const heading = root.querySelector('h1#Português')
  // Headings sit in wrapper divs that are siblings of the section's content.
  let node = heading?.closest('.mw-heading1') ?? heading
  if (!node) return null

  const entries: DefinitionEntry[] = []
  const lemmas = new Set<string>()
  let current: DefinitionEntry | null = null

  for (node = node.nextElementSibling; node; node = node.nextElementSibling) {
    const el = node as Element
    if (el.matches('.mw-heading1, h1')) break
    if (el.matches('.mw-heading2, h2')) {
      const h = el.matches('h2') ? el : el.querySelector('h2')
      h?.querySelectorAll('sup').forEach((s) => s.remove())
      const pos = clean(h?.textContent ?? '')
      current = pos && !SKIP.test(pos) ? { pos, gram: '', senses: [] } : null
      continue
    }
    if (el.matches('.mw-heading, h3, h4, h5')) {
      current = null
      continue
    }
    if (!current) continue
    if (el.matches('p') && !current.senses.length) {
      // "masculino", "feminino plural"; skips notes like "(Datação: 1101)".
      current.gram = clean([...el.querySelectorAll(':scope > i')].map((i) => i.textContent ?? '').join(' '))
      continue
    }
    if (el.matches('ol')) {
      for (const li of el.querySelectorAll(':scope > li')) {
        const copy = li.cloneNode(true) as Element
        copy.querySelectorAll('ul, ol, dl, style, link, sup, .reference, figure, table').forEach((x) => x.remove())
        const sense = clean(copy.textContent ?? '')
        if (sense) current.senses.push(sense)
        // A form names its base word: in bold ("... do verbo **andar**") or last ("plural de anel").
        if (/^forma/i.test(current.pos) || /^(plural|feminino|masculino|diminutivo|aumentativo) de /i.test(sense)) {
          const links = li.querySelectorAll(':scope > b > a[title], :scope > a[title]')
          const bold = li.querySelector(':scope > b > a[title]')
          const lemma = (bold ?? links[links.length - 1])?.getAttribute('title')
          if (lemma && lemma !== title && !lemma.includes(':') && !lemma.includes('(página não existe)')) lemmas.add(lemma)
        }
      }
      if (current.senses.length) {
        entries.push(current)
      }
      current = null
    }
  }

  if (!entries.length) return null
  return { title, entries, lemmas: [...lemmas] }
}

async function loadPage(word: string): Promise<Definition | null> {
  // The Portuguese section is almost always the first; fall back to the whole page.
  const first = await parsePage(word, 1)
  if (!first) return null
  const fromFirst = extractDefinition(first.title, first.html)
  if (fromFirst) return fromFirst
  const page = await parsePage(word)
  return page ? extractDefinition(page.title, page.html) : null
}

/** Likely singulars of a plural, most specific first ("missões" → "missão"). */
export function singularCandidates(word: string): string[] {
  if (!word.endsWith('s') || word.length < 4) return []
  const out: string[] = []
  const swap = (from: string, to: string) => word.endsWith(from) && out.push(word.slice(0, -from.length) + to)
  swap('ões', 'ão')
  swap('ães', 'ão')
  swap('ãs', 'ã')
  swap('éis', 'el')
  swap('óis', 'ol')
  swap('ns', 'm')
  if (!out.length) {
    out.push(word.slice(0, -1))
    if (/[rzs]es$/.test(word)) out.push(word.slice(0, -2))
  }
  return out
}

async function load(word: string): Promise<Definition | null> {
  const found = await loadPage(word)
  if (found) return found
  // Many plurals have no page of their own: show the singular's (the modal names it).
  for (const singular of singularCandidates(word)) {
    const d = await loadPage(singular)
    if (d) return d
  }
  return null
}

const cache = new Map<string, Promise<Definition | null>>()

/** Resolves to null when Wiktionary has no Portuguese definition; rejects on network errors. */
export function fetchDefinition(word: string): Promise<Definition | null> {
  const key = word.toLowerCase()
  let p = cache.get(key)
  if (!p) {
    p = load(key)
    cache.set(key, p)
    p.catch(() => cache.delete(key)) // let a later attempt retry
  }
  return p
}
