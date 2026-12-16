'use server'

import { fetchSeasonInfo, type SeasonInfo } from '@/lib/seasons'

export async function checkSeasonsAction(ids: string[]): Promise<Record<string, SeasonInfo>> {
  return fetchSeasonInfo(ids.slice(0, 1000))
}
