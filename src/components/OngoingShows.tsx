'use client'

import { useId, useMemo, useState } from 'react'
import { CalendarClock, CircleAlert, CircleHelp, Hourglass, Loader2, Radio, RotateCw, type LucideIcon } from 'lucide-react'
import { formatDay, relativeDays } from '@/lib/dates'
import { isOngoing, sortOngoing, type OngoingInfo, type OngoingStatus } from '@/lib/ongoing'
import type { WatchedShow } from '@/lib/types'
import { Poster } from './Poster'

/** Quantas aparecem antes do "Ver todas". */
export const ONGOING_PREVIEW = 6

interface Props {
  watched: WatchedShow[]
  infos: Record<string, OngoingInfo>
  pending: number
  error: string | null
  onRetry: () => void
}

const BADGE: Record<Exclude<OngoingStatus, 'ended' | 'unknown'>, { label: string; icon: LucideIcon; className: string }> = {
  airing: { label: 'Em exibição', icon: Radio, className: 'text-accent bg-accent-soft' },
  'new-season': { label: 'Nova temporada a caminho', icon: CalendarClock, className: 'text-warning bg-warning-soft' },
  waiting: { label: 'Aguardando nova temporada', icon: Hourglass, className: 'text-text-secondary bg-zinc-800' },
  uncertain: { label: 'Renovação incerta', icon: CircleHelp, className: 'text-text-muted bg-zinc-800' },
}

export function detail(info: OngoingInfo): string {
  const when = info.nextDate ? `${formatDay(info.nextDate)} (${relativeDays(info.nextDate)})` : null
  switch (info.status) {
    case 'airing': {
      const ep = info.nextSeason && info.nextEpisode ? `T${info.nextSeason}E${info.nextEpisode}` : 'Próximo episódio'
      return when ? `${ep} em ${when}` : `${ep} sem data`
    }
    case 'new-season': {
      const season = info.nextSeason ? `Temporada ${info.nextSeason}` : 'Nova temporada'
      return when ? `${season} estreia ${when}` : `${season} ainda sem data`
    }
    case 'waiting':
      return info.lastSeason
        ? `${info.lastSeason} temporada${info.lastSeason > 1 ? 's' : ''} até agora · sem data de volta`
        : 'Não foi encerrada · sem data de volta'
    case 'uncertain':
      return 'A fonte não confirma se ela volta'
    default:
      return ''
  }
}

export function OngoingShows({ watched, infos, pending, error, onRetry }: Props) {
  const [expanded, setExpanded] = useState(false)
  const listId = useId()

  const { ongoing, unknown, checked } = useMemo(() => {
    const ongoing: { show: WatchedShow; info: OngoingInfo; title: string }[] = []
    const unknown: WatchedShow[] = []
    let checked = 0
    for (const show of watched) {
      const info = infos[show.id]
      if (!info) continue
      checked++
      if (isOngoing(info)) ongoing.push({ show, info, title: show.title })
      else if (info.status === 'unknown') unknown.push(show)
    }
    return { ongoing: sortOngoing(ongoing), unknown, checked }
  }, [watched, infos])

  if (watched.length === 0) return null

  const loading = pending > 0
  const visible = expanded ? ongoing : ongoing.slice(0, ONGOING_PREVIEW)
  const hidden = ongoing.length - visible.length

  return (
    <section aria-labelledby="ongoing-title" aria-busy={loading} className="bg-surface/60 border border-border rounded-lg p-4 md:p-5 space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="ongoing-title" className="flex items-center gap-2 text-base sm:text-lg font-semibold text-text-primary">
          <CalendarClock aria-hidden="true" className="size-5 text-warning" />
          Ainda não terminaram
        </h2>
        {ongoing.length > 0 && (
          <span className="text-xs text-text-muted flex-shrink-0">
            {ongoing.length} série{ongoing.length !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      <p role="status" className={loading ? 'flex items-center gap-1.5 text-sm text-text-muted' : 'sr-only'}>
        {loading ? (
          <>
            <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
            Verificando {pending} série{pending !== 1 ? 's' : ''}…
          </>
        ) : checked > 0 ? (
          `${ongoing.length} série${ongoing.length !== 1 ? 's' : ''} da sua lista ainda não terminaram`
        ) : null}
      </p>

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-2 p-3 bg-danger-soft border border-danger-text/40 rounded-md text-danger-text text-sm">
          <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
          <span className="flex-1 min-w-40">{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="flex items-center gap-1.5 min-h-11 md:min-h-9 px-3 rounded-sm border border-danger-text/40 text-danger-text hover:bg-danger-soft"
          >
            <RotateCw aria-hidden="true" className="size-4" /> Tentar de novo
          </button>
        </div>
      )}

      {ongoing.length === 0 && loading && (
        <ul aria-hidden="true" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="flex items-center gap-3 bg-surface border border-border rounded-md p-2.5 animate-pulse motion-reduce:animate-none">
              <div className="w-12 aspect-[2/3] rounded bg-zinc-800 flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-2/3 bg-zinc-800 rounded" />
                <div className="h-3 w-1/2 bg-zinc-800 rounded" />
              </div>
            </li>
          ))}
        </ul>
      )}

      {ongoing.length === 0 && !loading && checked > 0 && (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <Hourglass aria-hidden="true" className="size-6 text-text-subtle" strokeWidth={1.75} />
          <p className="text-sm text-text-secondary">Nenhuma série da sua lista está em andamento.</p>
          <p className="text-xs text-text-muted">Pelo que as fontes dizem, todas já terminaram.</p>
        </div>
      )}

      {ongoing.length > 0 && (
        <ul id={listId} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {visible.map(({ show, info }) => {
            const badge = BADGE[info.status as keyof typeof BADGE]
            const Icon = badge.icon
            return (
              <li key={show.id} className="min-w-0 flex items-center gap-3 bg-surface/80 border border-border rounded-md p-2.5">
                <Poster src={show.poster} title={show.title} decorative className="w-12 aspect-[2/3] rounded flex-shrink-0 text-xs object-cover" />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm text-text-primary font-medium line-clamp-2 break-words" title={show.title}>{show.title}</p>
                  <p className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${badge.className}`}>
                    <Icon aria-hidden="true" className="size-3.5" />
                    {badge.label}
                  </p>
                  <p className="text-xs text-text-muted">{detail(info)}</p>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {(hidden > 0 || expanded) && ongoing.length > ONGOING_PREVIEW && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((e) => !e)}
          className="w-full min-h-11 md:min-h-9 rounded-md border border-border-strong text-sm text-text-secondary hover:border-zinc-500 hover:bg-zinc-800/70"
        >
          {expanded ? 'Mostrar menos' : `Ver todas (${ongoing.length})`}
        </button>
      )}

      {unknown.length > 0 && !loading && (
        <details className="text-xs text-text-muted">
          <summary className="cursor-pointer min-h-11 md:min-h-0 flex items-center gap-1.5 rounded-sm hover:text-text-secondary">
            <CircleHelp aria-hidden="true" className="size-4" />
            {unknown.length} série{unknown.length !== 1 ? 's' : ''} sem status confirmado
          </summary>
          <p className="mt-2">
            Não achei informação de status para estas, então elas podem estar em andamento: {unknown.map((s) => s.title).join(', ')}.
          </p>
        </details>
      )}

      <p className="text-xs text-text-subtle">Status do JustWatch e do TVmaze, atualizado a cada 3 dias.</p>
    </section>
  )
}
