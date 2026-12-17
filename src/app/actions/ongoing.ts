'use server'

import { classifyOngoing, ONGOING_BATCH, type OngoingInfo } from '@/lib/ongoing'
import { enforce } from '@/lib/rateLimit'
import { fetchSeasonInfo, todayISO } from '@/lib/seasons'
import { fetchTvmazeShows } from '@/lib/tvmaze'

/**
 * Status "ainda não terminou" das séries (ids do JustWatch).
 * Não usa IA: JustWatch (estreias e id do IMDb) + TVmaze (status e próximo episódio).
 */
export async function checkOngoingAction(ids: string[]): Promise<Record<string, OngoingInfo>> {
  await enforce('ongoing', 30, 10 * 60)
  const valid = (Array.isArray(ids) ? ids : [])
    .filter((id) => typeof id === 'string' && /^ts\d+$/.test(id))
    .slice(0, ONGOING_BATCH)
  if (valid.length === 0) return {}

  const seasons = await fetchSeasonInfo(valid)
  const imdbIds = valid.map((id) => seasons[id]?.imdbId).filter((x): x is string => !!x)
  const tv = await fetchTvmazeShows(imdbIds)
  const today = todayISO()

  const out: Record<string, OngoingInfo> = {}
  for (const id of valid) {
    const jw = seasons[id] ?? null
    const imdb = jw?.imdbId
    out[id] = classifyOngoing(jw, imdb ? tv[imdb] ?? null : null, today)
  }
  return out
}
