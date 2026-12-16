import { packagesToProviders } from './providers'

const JUSTWATCH_API = 'https://apis.justwatch.com/graphql'
const COUNTRY = 'BR'
const LANGUAGE = 'pt-BR'

/** Série como o app enxerga: dados do JustWatch já normalizados. */
export interface Show {
  id: string
  title: string
  originalTitle: string
  year: number | null
  poster: string
  imdbScore: number | null
  imdbVotes: number | null
  genres: string[]
  description: string
  /** ids de PROVIDERS onde a série está por assinatura/grátis no Brasil */
  providers: string[]
}

const SEARCH_QUERY = `
  query SearchShows($country: Country!, $language: Language!, $first: Int!, $filter: TitleFilter) {
    popularTitles(country: $country, first: $first, filter: $filter) {
      edges {
        node {
          id
          content(country: $country, language: $language) {
            title
            originalTitle
            originalReleaseYear
            posterUrl
            shortDescription
            scoring { imdbScore imdbVotes }
            genres { translation(language: "pt") }
          }
          offers(country: $country, platform: WEB) {
            monetizationType
            package { shortName }
          }
        }
      }
    }
  }
`

const STREAMING_TYPES = new Set(['FLATRATE', 'FREE', 'ADS'])

function posterUrl(path: string | null | undefined): string {
  if (!path) return ''
  return `https://images.justwatch.com${path.replace('{profile}', 's332').replace('{format}', 'webp')}`
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toShow(node: any): Show {
  const c = node.content ?? {}
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const offers: any[] = node.offers ?? []
  const packages = offers
    .filter((o) => STREAMING_TYPES.has(o.monetizationType))
    .map((o) => o.package?.shortName)
    .filter(Boolean)
  return {
    id: node.id,
    title: (c.title ?? '').trim(),
    originalTitle: (c.originalTitle ?? c.title ?? '').trim(),
    year: c.originalReleaseYear ?? null,
    poster: posterUrl(c.posterUrl),
    imdbScore: c.scoring?.imdbScore ?? null,
    imdbVotes: c.scoring?.imdbVotes ?? null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    genres: (c.genres ?? []).map((g: any) => g.translation).filter(Boolean),
    description: c.shortDescription ?? '',
    providers: packagesToProviders(packages),
  }
}

export async function searchShows(query: string, limit = 8): Promise<Show[]> {
  const q = query.trim()
  if (!q) return []
  try {
    const res = await fetch(JUSTWATCH_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        query: SEARCH_QUERY,
        variables: {
          country: COUNTRY,
          language: LANGUAGE,
          first: limit,
          filter: { searchQuery: q, objectTypes: ['SHOW'] },
        },
      }),
      next: { revalidate: 60 * 60 * 12 },
    })
    if (!res.ok) return []
    const data = await res.json()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const edges: any[] = data?.data?.popularTitles?.edges ?? []
    return edges.map((e) => toShow(e.node))
  } catch {
    return []
  }
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/^(the|a|o|os|as)\s+/, '')
    .replace(/[^a-z0-9]+/g, '')
}

/** Similaridade de Dice sobre bigramas (0..1) entre strings já normalizadas. */
export function similarity(a: string, b: string): number {
  if (a === b) return 1
  if (a.length < 2 || b.length < 2) return 0
  const grams = (s: string) => {
    const m = new Map<string, number>()
    for (let i = 0; i < s.length - 1; i++) {
      const g = s.slice(i, i + 2)
      m.set(g, (m.get(g) ?? 0) + 1)
    }
    return m
  }
  const ga = grams(a)
  const gb = grams(b)
  let inter = 0
  for (const [g, n] of ga) inter += Math.min(n, gb.get(g) ?? 0)
  return (2 * inter) / (a.length - 1 + (b.length - 1))
}

const MIN_SIMILARITY = 0.6

/**
 * Escolhe o melhor resultado para um título "solto" (vindo da IA ou de uma lista colada).
 * Ordem: título exato (PT ou original) > mais parecido > mais popular no JustWatch.
 * Se `year` vier, ganha quem for parecido o bastante e tiver o ano batendo (±1).
 * `strict`: se nada for parecido, retorna null (candidatos da IA); senão cai no mais popular (listas coladas).
 */
export function pickBestMatch(
  results: Show[],
  title: string,
  year?: number | null,
  strict = true
): Show | null {
  if (results.length === 0) return null
  const target = normalize(title)
  const scored = results
    .map((show, index) => {
      const score = Math.max(similarity(target, normalize(show.title)), similarity(target, normalize(show.originalTitle)))
      return { show, index, score }
    })
    .filter((s) => s.score >= MIN_SIMILARITY)
    .sort((a, b) => b.score - a.score || a.index - b.index)

  if (scored.length === 0) return strict ? null : results[0]
  if (year) {
    const byYear = scored.find((s) => s.show.year !== null && Math.abs(s.show.year - year) <= 1)
    if (byYear) return byYear.show
  }
  return scored[0].show
}

export async function resolveShow(title: string, year?: number | null, strict = true): Promise<Show | null> {
  const results = await searchShows(title, 5)
  return pickBestMatch(results, title, year, strict)
}
