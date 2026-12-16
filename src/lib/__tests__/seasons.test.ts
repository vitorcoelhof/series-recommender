import { computeAlerts, parseSeasonNode, todayISO } from '../seasons'
import type { WatchedShow } from '../types'

const node = (seasons: [number, string[], number?][], upcoming: [string, string][] = [], offers: string[] = []) => ({
  totalSeasonCount: seasons.length,
  content: { upcomingReleases: upcoming.map(([releaseDate, shortName]) => ({ releaseDate, package: { shortName } })) },
  seasons: seasons.map(([seasonNumber, dates, originalReleaseYear]) => ({
    content: { seasonNumber, originalReleaseYear: originalReleaseYear ?? null, upcomingReleases: dates.map((releaseDate) => ({ releaseDate })) },
  })),
  offers: offers.map((shortName) => ({ monetizationType: 'FLATRATE', package: { shortName } })),
})

const show = (over: Partial<WatchedShow> = {}): WatchedShow => ({ id: 'ts1', title: 'X', originalTitle: 'X', year: 2020, poster: '', ...over })

describe('parseSeasonNode', () => {
  it('separa temporadas lançadas da próxima anunciada', () => {
    const info = parseSeasonNode(node([[1, []], [2, ['2026-12-18']]], [['2026-12-18', 'pmp'], ['2026-12-18', 'ppp']], ['pmp']), '2026-12-16')!
    expect(info.released).toBe(1)
    expect(info.upcoming).toEqual({ season: 2, date: '2026-12-18', providers: ['paramount'] })
    expect(info.providers).toEqual(['paramount'])
  })
  it('depois da data a temporada conta como lançada', () => {
    const info = parseSeasonNode(node([[1, []], [2, ['2026-12-18']]]), '2026-12-19')!
    expect(info.released).toBe(2)
    expect(info.upcoming).toBeNull()
  })
  it('temporada antiga chegando em outro streaming não é estreia', () => {
    const info = parseSeasonNode(node([[1, ['2027-01-03'], 2010], [2, [], 2012]]), '2026-12-16')!
    expect(info.released).toBe(2)
    expect(info.upcoming).toBeNull()
  })
  it('ignora especiais (temporada 0)', () => {
    expect(parseSeasonNode(node([[0, []], [1, []]]), '2026-01-01')!.released).toBe(1)
  })
})

describe('computeAlerts', () => {
  const soonInfo = { released: 1, upcoming: { season: 2, date: '2026-12-18', providers: ['paramount'] }, providers: ['paramount'] }
  it('avisa estreia anunciada mesmo sem baseline salva', () => {
    const a = computeAlerts([show()], { ts1: soonInfo })
    expect(a).toHaveLength(1)
    expect(a[0]).toMatchObject({ kind: 'soon', season: 2, date: '2026-12-18' })
  })
  it('some depois do "ok" (snooze) e volta como "nova" quando lança', () => {
    expect(computeAlerts([show({ seasonsSeen: 1, snoozedUntil: '2026-12-18' })], { ts1: soonInfo })).toHaveLength(0)
    const released = { released: 2, upcoming: null, providers: ['paramount'] }
    const a = computeAlerts([show({ seasonsSeen: 1, snoozedUntil: '2026-12-18' })], { ts1: released })
    expect(a[0]).toMatchObject({ kind: 'new', from: 2, to: 2 })
  })
  it('não avisa nada sem novidade', () => {
    expect(computeAlerts([show({ seasonsSeen: 3 })], { ts1: { released: 3, upcoming: null, providers: [] } })).toHaveLength(0)
    expect(computeAlerts([show()], { ts1: { released: 3, upcoming: null, providers: [] } })).toHaveLength(0)
  })
})

it('todayISO usa formato YYYY-MM-DD', () => {
  expect(todayISO(new Date('2026-12-16T12:00:00Z'))).toBe('2026-12-16')
})
