'use server'

import { resolveShow } from '@/lib/justwatch'
import { enforce, RateLimitError } from '@/lib/rateLimit'
import { parseSeriesList } from '@/lib/parser'
import type { WatchedShow } from '@/lib/types'

/** Recebe texto livre (uma série por linha) e devolve as séries resolvidas no JustWatch. */
export async function importListAction(raw: string): Promise<{ found: WatchedShow[]; notFound: string[]; error?: string }> {
  try {
    await enforce('import', 10, 10 * 60)
  } catch (e) {
    if (e instanceof RateLimitError) return { found: [], notFound: [], error: e.message }
    throw e
  }
  const titles = [...new Set(parseSeriesList(String(raw ?? '').slice(0, 30_000)))].slice(0, 300)
  const found: WatchedShow[] = []
  const notFound: string[] = []

  const BATCH = 8
  for (let i = 0; i < titles.length; i += BATCH) {
    const batch = titles.slice(i, i + BATCH)
    const shows = await Promise.all(batch.map((t) => resolveShow(t, null, false).catch(() => null)))
    shows.forEach((show, j) => {
      if (!show) { notFound.push(batch[j]); return }
      if (found.some((f) => f.id === show.id)) return
      found.push({ id: show.id, title: show.title, originalTitle: show.originalTitle, year: show.year, poster: show.poster })
    })
  }
  return { found, notFound }
}
