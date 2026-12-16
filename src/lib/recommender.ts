import { getCandidates, type Candidate } from './llm'
import { normalize, resolveShow, type Show } from './justwatch'
import { PROVIDERS } from './providers'
import type { WatchedShow } from './types'

export interface Recommendation extends Show {
  reason: string
  /** streamings do usuário onde a série está */
  matchedProviders: string[]
}

export interface RecommendInput {
  watched: WatchedShow[]
  /** ids (de watched) usados como base; vazio = todas */
  basisIds: string[]
  providers: string[]
  /** títulos já mostrados anteriormente, para não repetir em "gerar mais" */
  exclude: string[]
}

export interface RecommendResult {
  items: Recommendation[]
  /** quantos candidatos a IA sugeriu mas não estavam nos seus streamings */
  discarded: number
}

const TARGET = 8
const MAX_ROUNDS = 2

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let i = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++
      out[idx] = await fn(items[idx])
    }
  })
  await Promise.all(workers)
  return out
}

/** Filtra candidatos resolvidos: tem que estar nos streamings do usuário e não pode ser algo já visto/mostrado. */
export function filterCandidates(
  resolved: { candidate: Candidate; show: Show | null }[],
  opts: { providers: string[]; watchedIds: Set<string>; seenTitles: Set<string>; seenIds: Set<string> }
): { kept: Recommendation[]; discarded: number } {
  const kept: Recommendation[] = []
  let discarded = 0
  for (const { candidate, show } of resolved) {
    if (!show) { discarded++; continue }
    if (opts.watchedIds.has(show.id) || opts.seenIds.has(show.id)) continue
    if (opts.seenTitles.has(normalize(show.originalTitle)) || opts.seenTitles.has(normalize(show.title))) continue
    const matchedProviders = show.providers.filter((p) => opts.providers.includes(p))
    if (matchedProviders.length === 0) { discarded++; continue }
    opts.seenIds.add(show.id)
    kept.push({ ...show, reason: candidate.reason, matchedProviders })
  }
  return { kept, discarded }
}

export async function recommend(input: RecommendInput): Promise<RecommendResult> {
  const providerNames = PROVIDERS.filter((p) => input.providers.includes(p.id)).map((p) => p.name)
  if (providerNames.length === 0) throw new Error('Selecione pelo menos um streaming')
  if (input.watched.length === 0) throw new Error('Adicione pelo menos uma série que você já viu')

  const label = (w: WatchedShow) => (w.year ? `${w.originalTitle || w.title} (${w.year})` : w.originalTitle || w.title)
  const watchedLabels = input.watched.map(label)
  const basis = input.basisIds.length > 0 ? input.watched.filter((w) => input.basisIds.includes(w.id)) : input.watched
  const basisLabels = basis.map(label)

  const watchedIds = new Set(input.watched.map((w) => w.id))
  const seenTitles = new Set([
    ...input.watched.flatMap((w) => [normalize(w.title), normalize(w.originalTitle)]),
    ...input.exclude.map(normalize),
  ])
  const seenIds = new Set<string>()
  const exclude = [...input.exclude]

  const items: Recommendation[] = []
  let discarded = 0

  for (let round = 0; round < MAX_ROUNDS && items.length < TARGET; round++) {
    const candidates = await getCandidates({
      watched: watchedLabels,
      basis: basisLabels,
      providerNames,
      exclude,
      count: 15,
    })
    const resolved = await mapLimit(candidates, 6, async (candidate) => ({
      candidate,
      show: await resolveShow(candidate.title, candidate.year).catch(() => null),
    }))
    const res = filterCandidates(resolved, { providers: input.providers, watchedIds, seenTitles, seenIds })
    items.push(...res.kept)
    discarded += res.discarded
    exclude.push(...candidates.map((c) => c.title))
  }

  return { items: items.slice(0, TARGET), discarded }
}
