import { normalize, pickBestMatch, type Show } from '../justwatch'
import { filterCandidates } from '../recommender'
import { packagesToProviders } from '../providers'
import { parseCandidates } from '../llm'

jest.mock('groq-sdk', () => jest.fn())

const show = (over: Partial<Show>): Show => ({
  id: 'ts1', title: 'X', originalTitle: 'X', year: 2020, poster: '', imdbScore: null, imdbVotes: null,
  genres: [], description: '', providers: [], ...over,
})

describe('normalize', () => {
  it('ignora acento, artigo e pontuação', () => {
    expect(normalize('The Blacklist')).toBe(normalize('Blacklist'))
    expect(normalize('Ressureição')).toBe('ressureicao')
    expect(normalize('Dr. House')).toBe('drhouse')
  })
})

describe('pickBestMatch', () => {
  const results = [
    show({ id: 'a', title: 'Pinguim', originalTitle: 'The Penguin', year: 2024 }),
    show({ id: 'b', title: 'Pororo: O pequeno pinguim', originalTitle: 'Pororo', year: 2003 }),
  ]
  it('acha pelo título em PT ou original', () => {
    expect(pickBestMatch(results, 'Pinguim')?.id).toBe('a')
    expect(pickBestMatch(results, 'The Penguin')?.id).toBe('a')
  })
  it('modo estrito rejeita resultado sem relação', () => {
    expect(pickBestMatch(results, 'Succession')).toBeNull()
    expect(pickBestMatch(results, 'Succession', null, false)?.id).toBe('a')
  })
  it('desempata por ano', () => {
    const r = [show({ id: 'old', title: 'Shogun', year: 1980 }), show({ id: 'new', title: 'Shogun', year: 2024 })]
    expect(pickBestMatch(r, 'Shōgun', 2024)?.id).toBe('new')
  })
})

describe('packagesToProviders', () => {
  it('agrupa variações do mesmo streaming', () => {
    expect(packagesToProviders(['nfx', 'nfa', 'mxx', 'zzz'])).toEqual(['netflix', 'max'])
  })
})

describe('filterCandidates', () => {
  it('mantém só o que está nos streamings do usuário e não foi visto', () => {
    const resolved = [
      { candidate: { title: 'A', year: null, reason: 'r1' }, show: show({ id: '1', title: 'A', providers: ['netflix'] }) },
      { candidate: { title: 'B', year: null, reason: 'r2' }, show: show({ id: '2', title: 'B', providers: ['disney'] }) },
      { candidate: { title: 'C', year: null, reason: 'r3' }, show: show({ id: '3', title: 'C', providers: ['netflix'] }) },
      { candidate: { title: 'D', year: null, reason: 'r4' }, show: null },
      { candidate: { title: 'A', year: null, reason: 'dup' }, show: show({ id: '1', title: 'A', providers: ['netflix'] }) },
    ]
    const { kept, discarded } = filterCandidates(resolved, {
      providers: ['netflix'], watchedIds: new Set(['3']), seenTitles: new Set(), seenIds: new Set(),
    })
    expect(kept.map((k) => k.id)).toEqual(['1'])
    expect(kept[0].matchedProviders).toEqual(['netflix'])
    expect(discarded).toBe(2)
  })
})

describe('parseCandidates', () => {
  it('extrai JSON mesmo com texto em volta', () => {
    const out = parseCandidates('ok:\n{"series":[{"title":"Dark","year":"2017","reason":"r"},{"title":""}]}')
    expect(out).toEqual([{ title: 'Dark', year: 2017, reason: 'r' }])
  })
})
