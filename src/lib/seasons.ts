import { packagesToProviders } from './providers'
import type { WatchedShow } from './types'

const JUSTWATCH_API = 'https://apis.justwatch.com/graphql'

export interface SeasonInfo {
  /** Temporadas já lançadas (sem estreia futura) */
  released: number
  /** Próxima temporada anunciada com data futura */
  upcoming: { season: number; date: string; providers: string[] } | null
  /** Streamings (ids de PROVIDERS) onde a série está hoje */
  providers: string[]
  /** id do IMDb (para cruzar com o TVmaze), quando o JustWatch tem */
  imdbId?: string
}

const FRAGMENT = `
  fragment F on Show {
    totalSeasonCount
    content(country: BR, language: "pt-BR") {
      upcomingReleases { releaseDate package { shortName } }
      externalIds { imdbId }
    }
    seasons {
      content(country: BR, language: "pt-BR") {
        seasonNumber
        originalReleaseYear
        upcomingReleases { releaseDate }
      }
    }
    offers(country: BR, platform: WEB) { monetizationType package { shortName } }
  }
`

const STREAMING_TYPES = new Set(['FLATRATE', 'FREE', 'ADS'])

export function todayISO(now = new Date()): string {
  // Data no fuso de Brasília, que é o que interessa pro usuário
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now)
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseSeasonNode(node: any, today: string): SeasonInfo | null {
  if (!node) return null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const seasons: any[] = node.seasons ?? []
  let released = 0
  let upcoming: SeasonInfo['upcoming'] = null
  for (const s of seasons) {
    const n: number = s?.content?.seasonNumber ?? 0
    if (n <= 0) continue // especiais
    const future = ((s.content.upcomingReleases ?? []) as { releaseDate?: string }[])
      .map((r) => r.releaseDate)
      .filter((d): d is string => !!d && d > today)
      .sort()
    // Temporada antiga com "data futura" = chegando em outro streaming, não é estreia
    const year: number | null = s.content.originalReleaseYear ?? null
    const isPremiere = year === null || year >= Number(today.slice(0, 4))
    if (future.length > 0 && isPremiere) {
      if (!upcoming || n < upcoming.season) upcoming = { season: n, date: future[0], providers: [] }
    } else {
      released = Math.max(released, n)
    }
  }
  if (seasons.length === 0) released = node.totalSeasonCount ?? 0

  if (upcoming) {
    const date = upcoming.date
    const pkgs = ((node.content?.upcomingReleases ?? []) as { releaseDate?: string; package?: { shortName?: string } }[])
      .filter((r) => r.releaseDate === date)
      .map((r) => r.package?.shortName)
      .filter((x): x is string => !!x)
    upcoming.providers = packagesToProviders(pkgs)
  }

  const offers = ((node.offers ?? []) as { monetizationType: string; package?: { shortName?: string } }[])
    .filter((o) => STREAMING_TYPES.has(o.monetizationType))
    .map((o) => o.package?.shortName)
    .filter((x): x is string => !!x)

  const imdbId: unknown = node.content?.externalIds?.imdbId
  return {
    released,
    upcoming,
    providers: packagesToProviders(offers),
    ...(typeof imdbId === 'string' && /^tt\d+$/.test(imdbId) ? { imdbId } : {}),
  }
}

/** Busca info de temporadas para vários ids do JustWatch (em lotes, com alias no GraphQL). */
export async function fetchSeasonInfo(ids: string[]): Promise<Record<string, SeasonInfo>> {
  const valid = [...new Set(ids.filter((id) => /^ts\d+$/.test(id)))]
  const today = todayISO()
  const out: Record<string, SeasonInfo> = {}
  const BATCH = 25
  const batches: string[][] = []
  for (let i = 0; i < valid.length; i += BATCH) batches.push(valid.slice(i, i + BATCH))

  await Promise.all(
    batches.map(async (batch) => {
      const fields = batch.map((id, i) => `s${i}: node(id: "${id}") { ...F }`).join('\n')
      try {
        const res = await fetch(JUSTWATCH_API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ query: `query { ${fields} } ${FRAGMENT}` }),
          next: { revalidate: 60 * 60 * 6 },
        })
        if (!res.ok) return
        const data = (await res.json())?.data ?? {}
        batch.forEach((id, i) => {
          const info = parseSeasonNode(data[`s${i}`], today)
          if (info) out[id] = info
        })
      } catch {
        /* JustWatch fora: sem alertas desta vez */
      }
    })
  )
  return out
}

export type SeasonAlert =
  | { kind: 'new'; show: WatchedShow; from: number; to: number; providers: string[] }
  | { kind: 'soon'; show: WatchedShow; season: number; date: string; providers: string[] }

/** Baseline para quem ainda não tem: o que já foi lançado (estreias futuras viram alerta). */
export function baselineFor(info: SeasonInfo): number {
  return info.released
}

export function computeAlerts(watched: WatchedShow[], infos: Record<string, SeasonInfo>): SeasonAlert[] {
  const alerts: SeasonAlert[] = []
  for (const show of watched) {
    const info = infos[show.id]
    if (!info) continue
    const seen = show.seasonsSeen ?? baselineFor(info)
    if (info.upcoming && info.upcoming.season > seen && show.snoozedUntil !== info.upcoming.date) {
      alerts.push({
        kind: 'soon',
        show,
        season: info.upcoming.season,
        date: info.upcoming.date,
        providers: info.upcoming.providers.length ? info.upcoming.providers : info.providers,
      })
    } else if (info.released > seen) {
      alerts.push({ kind: 'new', show, from: seen + 1, to: info.released, providers: info.providers })
    }
  }
  // Novas primeiro, depois estreias mais próximas
  return alerts.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'new' ? -1 : 1
    return a.kind === 'soon' && b.kind === 'soon' ? a.date.localeCompare(b.date) : 0
  })
}
