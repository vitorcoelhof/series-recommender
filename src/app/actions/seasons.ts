'use server'

import { enforce } from '@/lib/rateLimit'
import { fetchSeasonInfo, type SeasonInfo } from '@/lib/seasons'

export async function checkSeasonsAction(ids: string[]): Promise<Record<string, SeasonInfo>> {
  await enforce('seasons', 30, 10 * 60)
  const valid = (Array.isArray(ids) ? ids : []).filter((id) => typeof id === 'string' && /^ts\d+$/.test(id))
  return fetchSeasonInfo(valid.slice(0, 500))
}
