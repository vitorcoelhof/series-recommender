import type { TvmazeEpisode, TvmazeShow } from './ongoing'

const TVMAZE_API = 'https://api.tvmaze.com'
/** O TVmaze permite ~20 chamadas a cada 10s por IP: poucas em paralelo e cache de 12h. */
const CONCURRENCY = 3
const REVALIDATE = 60 * 60 * 12

async function getJson(url: string, attempt = 0): Promise<unknown | null> {
  const res = await fetch(url, { headers: { Accept: 'application/json' }, next: { revalidate: REVALIDATE } })
  if (res.status === 429 && attempt < 2) {
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)))
    return getJson(url, attempt + 1)
  }
  if (!res.ok) return null
  return res.json()
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toEpisode(ep: any): TvmazeEpisode | null {
  if (!ep || typeof ep.season !== 'number') return null
  return {
    season: ep.season,
    number: typeof ep.number === 'number' ? ep.number : null,
    airdate: typeof ep.airdate === 'string' ? ep.airdate : '',
  }
}

/** Status e próximo/último episódio de uma série, pelo id do IMDb. null = não achou ou TVmaze fora. */
export async function fetchTvmazeShow(imdbId: string): Promise<TvmazeShow | null> {
  try {
    // O lookup redireciona para /shows/:id e perde o embed, então são duas chamadas
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const found = (await getJson(`${TVMAZE_API}/lookup/shows?imdb=${encodeURIComponent(imdbId)}`)) as any
    if (!found || typeof found.id !== 'number') return null
    if (found.status === 'Ended') return { status: 'Ended', next: null, previous: null }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const show = (await getJson(`${TVMAZE_API}/shows/${found.id}?embed[]=nextepisode&embed[]=previousepisode`)) as any
    if (!show) return { status: String(found.status ?? ''), next: null, previous: null }
    return {
      status: String(show.status ?? ''),
      next: toEpisode(show._embedded?.nextepisode),
      previous: toEpisode(show._embedded?.previousepisode),
    }
  } catch {
    return null
  }
}

/** Busca várias séries com concorrência limitada. */
export async function fetchTvmazeShows(imdbIds: string[]): Promise<Record<string, TvmazeShow | null>> {
  const out: Record<string, TvmazeShow | null> = {}
  const queue = [...new Set(imdbIds)]
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
      for (let id = queue.shift(); id; id = queue.shift()) out[id] = await fetchTvmazeShow(id)
    })
  )
  return out
}
