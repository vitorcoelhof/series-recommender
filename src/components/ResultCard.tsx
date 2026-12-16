'use client'

/* eslint-disable @next/next/no-img-element */
import { Check, Lightbulb, Star, ThumbsDown } from 'lucide-react'
import { providerById } from '@/lib/providers'
import type { Recommendation } from '@/lib/recommender'
import { Poster } from './Poster'

interface Props {
  item: Recommendation
  onWatched: () => void
  onDismiss: () => void
}

export function ResultCard({ item, onWatched, onDismiss }: Props) {
  const showOriginal = item.originalTitle && item.originalTitle !== item.title
  return (
    <article className="flex gap-3 rounded-lg border border-border bg-surface p-3 sm:gap-4 sm:p-4">
      <Poster src={item.poster} title={item.title} decorative className="aspect-[2/3] w-20 shrink-0 self-start rounded-sm sm:w-28" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div>
          <h3 className="font-semibold leading-tight text-text-primary">{item.title}</h3>
          {showOriginal && <p className="text-xs text-text-subtle">{item.originalTitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-text-muted">
          {item.imdbScore && (
            <span className="flex items-center gap-1 text-warning">
              <Star aria-hidden="true" className="size-3.5 fill-current" />
              <span className="sr-only">Nota IMDb</span>
              {item.imdbScore.toFixed(1)}
            </span>
          )}
          {item.year && <span>{item.year}</span>}
          {item.genres.length > 0 && <span className="truncate">{item.genres.slice(0, 3).join(' · ')}</span>}
        </div>
        <ul aria-label="Onde assistir" className="flex flex-wrap gap-1.5">
          {item.matchedProviders.map((id) => {
            const p = providerById(id)
            if (!p) return null
            return (
              <li key={id} className="flex items-center gap-1.5 rounded-full bg-zinc-800 py-0.5 pl-0.5 pr-2.5 text-xs text-text-secondary">
                <img src={p.icon} alt="" className="size-5 rounded-full" />
                {p.name}
              </li>
            )
          })}
        </ul>
        {item.reason && (
          <p className="flex gap-1.5 text-sm leading-snug text-text-secondary">
            <Lightbulb aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent" />
            <span>{item.reason}</span>
          </p>
        )}
        {item.description && <p className="line-clamp-3 text-xs leading-relaxed text-text-subtle">{item.description}</p>}
        <div className="mt-auto flex gap-2 pt-1">
          <button
            type="button"
            onClick={onWatched}
            aria-label={`Já assisti ${item.title}`}
            className="flex min-h-11 items-center gap-1.5 rounded-sm border border-border-strong px-3 text-xs text-text-secondary hover:border-accent hover:text-accent md:min-h-9"
          >
            <Check aria-hidden="true" className="size-4" /> Já assisti
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={`Não curti ${item.title}`}
            className="flex min-h-11 items-center gap-1.5 rounded-sm border border-border px-3 text-xs text-text-muted hover:border-zinc-500 hover:text-text-secondary md:min-h-9"
          >
            <ThumbsDown aria-hidden="true" className="size-4" /> Não curti
          </button>
        </div>
      </div>
    </article>
  )
}
