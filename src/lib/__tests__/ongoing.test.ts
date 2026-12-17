import { classifyOngoing, isOngoing, sortOngoing, type OngoingInfo, type TvmazeShow } from '../ongoing'
import type { SeasonInfo } from '../seasons'

const TODAY = '2026-12-17'
const jw = (over: Partial<SeasonInfo> = {}): SeasonInfo => ({ released: 2, upcoming: null, providers: [], ...over })
const tv = (status: string, next: TvmazeShow['next'] = null, previous: TvmazeShow['previous'] = { season: 2, number: 10, airdate: '2026-01-18' }): TvmazeShow => ({ status, next, previous })

describe('classifyOngoing', () => {
  it('estreia anunciada no JustWatch vira nova temporada, mesmo com TVmaze dizendo encerrada', () => {
    const info = classifyOngoing(jw({ upcoming: { season: 3, date: '2027-02-01', providers: [] } }), tv('Ended'), TODAY)
    expect(info).toMatchObject({ status: 'new-season', nextDate: '2027-02-01', nextSeason: 3 })
  })
  it('Running sem próximo episódio fica aguardando (caso Landman)', () => {
    expect(classifyOngoing(jw(), tv('Running'), TODAY)).toMatchObject({ status: 'waiting', lastSeason: 2 })
  })
  it('próximo episódio no meio da temporada é "em exibição"', () => {
    const info = classifyOngoing(jw(), tv('Running', { season: 2, number: 5, airdate: '2026-12-20' }, { season: 2, number: 4, airdate: '2026-12-13' }), TODAY)
    expect(info).toMatchObject({ status: 'airing', nextSeason: 2, nextEpisode: 5, nextDate: '2026-12-20' })
  })
  it('episódio 1 de uma temporada nova é estreia', () => {
    const info = classifyOngoing(jw(), tv('Running', { season: 3, number: 1, airdate: '2027-03-01' }), TODAY)
    expect(info).toMatchObject({ status: 'new-season', nextSeason: 3, nextEpisode: null })
  })
  it('próximo episódio sem data ainda conta', () => {
    expect(classifyOngoing(jw(), tv('Running', { season: 3, number: 1, airdate: '' }), TODAY)).toMatchObject({ status: 'new-season', nextDate: null })
  })
  it('encerrada, indefinida e sem informação', () => {
    expect(classifyOngoing(jw(), tv('Ended'), TODAY).status).toBe('ended')
    expect(classifyOngoing(jw(), tv('To Be Determined'), TODAY).status).toBe('uncertain')
    expect(classifyOngoing(jw(), tv('In Development'), TODAY).status).toBe('waiting')
    expect(classifyOngoing(jw(), null, TODAY).status).toBe('unknown')
    expect(classifyOngoing(null, null, TODAY).status).toBe('unknown')
  })
})

describe('isOngoing / sortOngoing', () => {
  const mk = (title: string, status: OngoingInfo['status'], nextDate: string | null = null) => ({
    title,
    info: { status, nextDate, nextSeason: null, nextEpisode: null, lastSeason: null },
  })
  it('só entram as que não terminaram', () => {
    expect(['airing', 'new-season', 'waiting', 'uncertain', 'ended', 'unknown'].map((s) => isOngoing(mk('x', s as OngoingInfo['status']).info)))
      .toEqual([true, true, true, true, false, false])
  })
  it('ordena por status e depois pela data mais próxima', () => {
    const sorted = sortOngoing([mk('C', 'waiting'), mk('B', 'new-season', '2027-05-01'), mk('A', 'new-season', '2027-01-01'), mk('D', 'airing', '2026-12-20')])
    expect(sorted.map((s) => s.title)).toEqual(['D', 'A', 'B', 'C'])
  })
})
