'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CircleAlert, Loader2, Tv } from 'lucide-react'
import { recommendAction } from '@/app/actions/recommend'
import { checkSeasonsAction } from '@/app/actions/seasons'
import { useOngoingShows } from '@/hooks/useOngoingShows'
import { useProfile } from '@/hooks/useProfile'
import type { Recommendation } from '@/lib/recommender'
import { baselineFor, computeAlerts, type SeasonAlert, type SeasonInfo } from '@/lib/seasons'
import type { WatchedShow } from '@/lib/types'
import { BasisPicker } from './BasisPicker'
import { OngoingShows } from './OngoingShows'
import { SeasonAlerts } from './SeasonAlerts'
import { SyncBar } from './SyncBar'
import { ProviderPicker } from './ProviderPicker'
import { ResultCard } from './ResultCard'
import { WatchedShows } from './WatchedShows'

const LOADING_MSGS = [
  'Lendo seu histórico de maratonas...',
  'Perguntando pra IA o que combina com você...',
  'Conferindo o que está nos seus streamings...',
  'Descartando o que você não tem acesso...',
]

function Section({ n, title, aside, children }: { n: number; title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`step-${n}`} className="bg-surface/60 border border-border rounded-lg p-4 md:p-5 space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={`step-${n}`} className="flex items-center gap-2.5 text-base sm:text-lg font-semibold text-text-primary">
          <span aria-hidden="true" className="size-6 rounded-full bg-text-primary text-bg text-xs font-bold flex items-center justify-center">{n}</span>
          <span className="sr-only">Passo {n}: </span>
          {title}
        </h2>
        {aside && <span className="text-xs text-text-muted flex-shrink-0">{aside}</span>}
      </div>
      {children}
    </section>
  )
}

export function RecommenderApp({ profileSlug = null, seedList }: { profileSlug?: string | null; seedList?: string }) {
  const { profile, ready, status, cloud, unlocked, seeding, update, unlock, lock, retry } = useProfile(profileSlug, seedList)
  const { providers, watched, mode, basisIds, dismissed } = profile

  const [results, setResults] = useState<Recommendation[]>([])
  const [shown, setShown] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingMsg, setLoadingMsg] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [seasonInfo, setSeasonInfo] = useState<Record<string, SeasonInfo>>({})
  const resultsRef = useRef<HTMLDivElement>(null)
  const requestedSeasons = useRef(new Set<string>())

  /** Só grava baseline de temporadas quando o perfil é editável (local ou nuvem desbloqueada). */
  const canPersist = !cloud || unlocked

  // Checa temporadas das séries da lista (só as que ainda não foram consultadas nesta sessão)
  useEffect(() => {
    if (!ready || seeding) return
    const missing = watched.map((w) => w.id).filter((id) => id.startsWith('ts') && !requestedSeasons.current.has(id))
    if (missing.length === 0) return
    missing.forEach((id) => requestedSeasons.current.add(id))
    checkSeasonsAction(missing)
      .then((infos) => setSeasonInfo((prev) => ({ ...prev, ...infos })))
      .catch(() => missing.forEach((id) => requestedSeasons.current.delete(id)))
  }, [ready, seeding, watched])

  // Fixa a baseline ("temporadas que você conhece") das séries que ainda não têm
  useEffect(() => {
    if (!canPersist || status === 'loading') return
    const needs = watched.some((w) => w.seasonsSeen === undefined && seasonInfo[w.id])
    if (!needs) return
    update((p) => ({
      ...p,
      watched: p.watched.map((w) =>
        w.seasonsSeen === undefined && seasonInfo[w.id] ? { ...w, seasonsSeen: baselineFor(seasonInfo[w.id]) } : w
      ),
    }))
  }, [canPersist, status, watched, seasonInfo, update])

  const ongoing = useOngoingShows(watched, ready && !seeding)

  const alerts = useMemo(() => computeAlerts(watched, seasonInfo), [watched, seasonInfo])

  function ackAlert(a: SeasonAlert) {
    update((p) => ({
      ...p,
      watched: p.watched.map((w) => {
        if (w.id !== a.show.id) return w
        const base = w.seasonsSeen ?? (seasonInfo[w.id] ? baselineFor(seasonInfo[w.id]) : 0)
        return a.kind === 'new' ? { ...w, seasonsSeen: a.to } : { ...w, seasonsSeen: base, snoozedUntil: a.date }
      }),
    }))
  }

  useEffect(() => {
    if (!loading) return
    const t = setInterval(() => setLoadingMsg((m) => (m + 1) % LOADING_MSGS.length), 2200)
    return () => clearInterval(t)
  }, [loading])

  // Mantém a seleção "só algumas" coerente quando uma série sai da lista
  const validBasis = basisIds.filter((id) => watched.some((w) => w.id === id))
  const effectiveBasis = mode === 'some' ? validBasis : []

  const blocker =
    providers.length === 0 ? 'Marque pelo menos um streaming'
    : watched.length === 0 ? 'Adicione séries que você já viu'
    : mode === 'some' && validBasis.length === 0 ? 'Escolha pelo menos uma série como base'
    : null

  function toggle(list: string[], id: string) {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
  }

  function addWatched(shows: WatchedShow[]) {
    update((p) => {
      const ids = new Set(p.watched.map((w) => w.id))
      const fresh = shows.filter((s) => !ids.has(s.id))
      return fresh.length ? { ...p, watched: [...fresh, ...p.watched] } : p
    })
  }

  function removeWatched(id: string) {
    update((p) => ({ ...p, watched: p.watched.filter((w) => w.id !== id), basisIds: p.basisIds.filter((b) => b !== id) }))
  }

  async function run(more: boolean) {
    if (blocker) return
    setLoading(true)
    setError(null)
    setInfo(null)
    setLoadingMsg(0)
    if (!more) {
      setResults([])
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    }

    const exclude = [...new Set([...dismissed, ...(more ? shown : [])])]
    const res = await recommendAction({ watched, basisIds: effectiveBasis, providers, exclude }).catch(() => null)
    setLoading(false)

    if (!res || !res.ok) {
      setError(res?.error ?? 'Não consegui gerar recomendações agora. Tenta de novo em instantes.')
      return
    }
    const { items, discarded } = res.data
    setResults((prev) => (more ? [...prev, ...items] : items))
    setShown((prev) => [...new Set([...(more ? prev : []), ...items.map((i) => i.originalTitle || i.title)])])
    if (items.length === 0) {
      setInfo('A IA sugeriu séries, mas nenhuma está nos streamings que você marcou. Tenta marcar mais streamings ou mudar a base.')
    } else if (discarded > 0) {
      setInfo(
        discarded === 1
          ? '1 sugestão ficou de fora por não estar nos seus streamings.'
          : `${discarded} sugestões ficaram de fora por não estarem nos seus streamings.`
      )
    }
  }

  function markWatched(item: Recommendation) {
    addWatched([{ id: item.id, title: item.title, originalTitle: item.originalTitle, year: item.year, poster: item.poster }])
    setResults((prev) => prev.filter((r) => r.id !== item.id))
  }

  function dismiss(item: Recommendation) {
    update((p) => ({ ...p, dismissed: [...new Set([...p.dismissed, item.originalTitle || item.title])].slice(-200) }))
    setResults((prev) => prev.filter((r) => r.id !== item.id))
  }

  return (
    <main className="min-h-screen px-4 md:px-6 pt-8 sm:pt-12 max-w-4xl mx-auto space-y-6 pb-[calc(var(--cta-h)+env(safe-area-inset-bottom)+1.5rem)]">
      <header className="text-center space-y-2 mb-6">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-text-primary">O que eu vejo agora?</h1>
        <p className="text-text-muted text-sm sm:text-base">
          Marque seus streamings, monte sua lista e receba séries que você <em>realmente</em> consegue assistir.
        </p>
      </header>

      {!ready ? (
        <div role="status" className="h-64 rounded-lg bg-surface/60 animate-pulse motion-reduce:animate-none"><span className="sr-only">Carregando…</span></div>
      ) : (
        <>
          {profileSlug && (
            <SyncBar status={status} unlocked={unlocked} onUnlock={unlock} onLock={lock} onRetry={retry} />
          )}
          <SeasonAlerts alerts={alerts} myProviders={providers} onAck={ackAlert} />
          <OngoingShows watched={watched} infos={ongoing.infos} pending={ongoing.pending} error={ongoing.error} onRetry={ongoing.retry} />

          <Section n={1} title="Seus streamings" aside={providers.length ? `${providers.length} marcado${providers.length !== 1 ? 's' : ''}` : null}>
            <ProviderPicker selected={providers} onToggle={(id) => update((p) => ({ ...p, providers: toggle(p.providers, id) }))} />
          </Section>

          <Section n={2} title="Séries que você já viu" aside={watched.length ? `${watched.length} na lista` : null}>
            {seeding && <p role="status" className="flex items-center gap-1.5 text-sm text-accent"><Loader2 aria-hidden="true" className="size-4 animate-spin" />Carregando sua lista salva...</p>}
            <WatchedShows
              watched={watched}
              onAdd={addWatched}
              onRemove={removeWatched}
              onClear={() => update((p) => ({ ...p, watched: [], basisIds: [] }))}
            />
          </Section>

          <Section n={3} title="Recomendar com base em">
            <BasisPicker
              mode={mode}
              onModeChange={(m) => update((p) => ({ ...p, mode: m }))}
              watched={watched}
              selected={validBasis}
              onToggle={(id) => update((p) => ({ ...p, basisIds: toggle(p.basisIds, id) }))}
            />
          </Section>

          <section ref={resultsRef} aria-labelledby="results-title" aria-busy={loading} className="scroll-mt-4 space-y-4 pt-2">
            {error && (
              <div role="alert" className="flex items-start gap-2 p-4 bg-danger-soft border border-danger-text/40 rounded-md text-danger-text text-sm">
                <CircleAlert aria-hidden="true" className="size-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {(results.length > 0 || loading) && (
              <h2 id="results-title" className="flex items-center gap-2 text-lg font-semibold text-text-primary">
                <Tv aria-hidden="true" className="size-5 text-text-secondary" /> Para você assistir
              </h2>
            )}
            {info && !loading && <p role="status" className="text-sm text-text-muted">{info}</p>}

            <div className="grid gap-3 md:grid-cols-2">
              {results.map((item) => (
                <ResultCard key={item.id} item={item} onWatched={() => markWatched(item)} onDismiss={() => dismiss(item)} />
              ))}
              {loading &&
                Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} aria-hidden="true" className="flex gap-4 bg-surface border border-border rounded-lg p-4 animate-pulse motion-reduce:animate-none">
                    <div className="w-20 sm:w-28 aspect-[2/3] rounded-lg bg-zinc-800" />
                    <div className="flex-1 space-y-2 pt-1">
                      <div className="h-4 w-2/3 bg-zinc-800 rounded" />
                      <div className="h-3 w-1/3 bg-zinc-800 rounded" />
                      <div className="h-3 w-full bg-zinc-800 rounded mt-4" />
                      <div className="h-3 w-5/6 bg-zinc-800 rounded" />
                    </div>
                  </div>
                ))}
            </div>
            <p role="status" className={loading ? 'flex items-center justify-center gap-2 text-sm text-text-muted' : 'sr-only'}>
              {loading && <><Loader2 aria-hidden="true" className="size-4 animate-spin" />{LOADING_MSGS[loadingMsg]}</>}
              {!loading && results.length > 0 && `${results.length} recomendações prontas`}
            </p>

            {results.length > 0 && !loading && (
              <button
                type="button"
                onClick={() => run(true)}
                className="w-full min-h-11 py-3 rounded-md border border-border-strong text-sm text-text-secondary hover:border-zinc-500 hover:bg-zinc-800/70"
              >
                Gerar mais sugestões
              </button>
            )}
          </section>
        </>
      )}

      {/* CTA fixo */}
      {ready && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/90 backdrop-blur px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="max-w-4xl mx-auto">
            <button
              type="button"
              disabled={!!blocker || loading}
              onClick={() => run(false)}
              className="focus-ring-light w-full min-h-12 py-3.5 rounded-md bg-accent-strong text-accent-ink font-semibold text-base hover:bg-accent transition
                flex items-center justify-center gap-2 disabled:bg-zinc-800 disabled:text-text-muted disabled:cursor-not-allowed"
            >
              {loading ? (
                <><Loader2 aria-hidden="true" className="size-5 animate-spin" />Pensando...</>
              ) : blocker ?? (
                <>Recomendar séries{mode === 'some' ? ` (base: ${validBasis.length})` : ''}<ArrowRight aria-hidden="true" className="size-5" /></>
              )}
            </button>
          </div>
        </div>
      )}
    </main>
  )
}
