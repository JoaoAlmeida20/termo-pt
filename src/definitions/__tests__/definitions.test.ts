import { describe, expect, it } from 'vitest'
import { singularCandidates } from '../wiktionary'
import { dictionaryLinks } from '../links'

describe('singularCandidates', () => {
  it('maps Portuguese plural endings to likely singulars', () => {
    expect(singularCandidates('missões')[0]).toBe('missão')
    expect(singularCandidates('ecrãs')[0]).toBe('ecrã')
    expect(singularCandidates('anéis')[0]).toBe('anel')
    expect(singularCandidates('homens')[0]).toBe('homem')
    expect(singularCandidates('vagas')).toEqual(['vaga'])
    expect(singularCandidates('hectares')).toEqual(['hectare', 'hectar'])
  })

  it('leaves words that are not plurals alone', () => {
    expect(singularCandidates('termo')).toEqual([])
    expect(singularCandidates('mas')).toEqual([])
  })
})

describe('dictionaryLinks', () => {
  it('lists Wiktionary first, then Priberam and Infopédia, with the word encoded', () => {
    const links = dictionaryLinks('Cação')
    expect(links.map((l) => l.name)).toEqual(['Wikcionário', 'Priberam', 'Infopédia'])
    expect(links[0].url).toBe('https://pt.wiktionary.org/wiki/ca%C3%A7%C3%A3o#Portugu%C3%AAs')
    expect(links[1].url).toBe('https://dicionario.priberam.org/ca%C3%A7%C3%A3o')
    expect(links[2].url).toBe('https://www.infopedia.pt/dicionarios/lingua-portuguesa/ca%C3%A7%C3%A3o')
  })
})
