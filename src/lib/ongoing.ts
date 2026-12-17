import type { SeasonInfo } from './seasons'

/**
 * Status de "a série ainda não terminou", juntando JustWatch (estreias anunciadas)
 * e TVmaze (status de produção e próximo episódio).
 *
 * - airing: temporada em exibição, com próximo episódio marcado
 * - new-season: nova temporada anunciada (com ou sem data)
 * - waiting: não foi encerrada nem cancelada, mas sem data de volta
 * - uncertain: a fonte diz que a renovação está indefinida
 * - ended: encerrada/cancelada (não aparece na seção)
 * - unknown: nenhuma fonte deu informação
 */
export type OngoingStatus = 'airing' | 'new-season' | 'waiting' | 'uncertain' | 'ended' | 'unknown'

export interface OngoingInfo {
  status: OngoingStatus
  /** YYYY-MM-DD do próximo episódio/estreia, quando há */
  nextDate: string | null
  nextSeason: number | null
  nextEpisode: number | null
  /** Última temporada já exibida */
  lastSeason: number | null
}

export interface TvmazeEpisode {
  season: number
  number: number | null
  airdate: string
}

export interface TvmazeShow {
  /** "Running" | "Ended" | "To Be Determined" | "In Development" */
  status: string
  next: TvmazeEpisode | null
  previous: TvmazeEpisode | null
}

/** Máximo de séries por chamada ao servidor; o cliente manda em lotes. */
export const ONGOING_BATCH = 25

export const UNKNOWN: OngoingInfo = { status: 'unknown', nextDate: null, nextSeason: null, nextEpisode: null, lastSeason: null }

/** Decide o status. Estreia anunciada no JustWatch vale mais que o TVmaze (pega revivals). */
export function classifyOngoing(jw: SeasonInfo | null, tv: TvmazeShow | null, today: string): OngoingInfo {
  const lastSeason = tv?.previous?.season ?? (jw && jw.released > 0 ? jw.released : null)
  const base = { ...UNKNOWN, lastSeason }

  if (jw?.upcoming) {
    return { ...base, status: 'new-season', nextDate: jw.upcoming.date, nextSeason: jw.upcoming.season }
  }
  if (!tv) return base

  const next = tv.next && (!tv.next.airdate || tv.next.airdate >= today) ? tv.next : null
  if (next) {
    const isPremiere = next.number === 1 || (tv.previous !== null && next.season > tv.previous.season)
    return {
      ...base,
      status: isPremiere ? 'new-season' : 'airing',
      nextDate: next.airdate || null,
      nextSeason: next.season,
      nextEpisode: isPremiere ? null : next.number,
    }
  }

  switch (tv.status) {
    case 'Ended':
      return { ...base, status: 'ended' }
    case 'Running':
    case 'In Development':
      return { ...base, status: 'waiting' }
    case 'To Be Determined':
      return { ...base, status: 'uncertain' }
    default:
      return base
  }
}

/** Séries "ainda não terminaram", na ordem que mais interessa: o que passa primeiro vem antes. */
const ORDER: Record<OngoingStatus, number> = { airing: 0, 'new-season': 1, waiting: 2, uncertain: 3, unknown: 4, ended: 5 }

export function isOngoing(info: OngoingInfo): boolean {
  return info.status === 'airing' || info.status === 'new-season' || info.status === 'waiting' || info.status === 'uncertain'
}

export function sortOngoing<T extends { info: OngoingInfo; title: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.info.status !== b.info.status) return ORDER[a.info.status] - ORDER[b.info.status]
    const da = a.info.nextDate ?? '9999'
    const db = b.info.nextDate ?? '9999'
    return da !== db ? da.localeCompare(db) : a.title.localeCompare(b.title, 'pt-BR')
  })
}
