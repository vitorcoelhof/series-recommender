'use client'

/* eslint-disable @next/next/no-img-element */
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
    <article className="flex gap-3 sm:gap-4 bg-zinc-900 border border-zinc-800 rounded-2xl p-3 sm:p-4">
      <Poster src={item.poster} title={item.title} className="w-20 sm:w-28 aspect-[2/3] rounded-lg flex-shrink-0 self-start" />
      <div className="flex flex-col gap-1.5 min-w-0 flex-1">
        <div>
          <h3 className="text-white font-semibold leading-tight">{item.title}</h3>
          {showOriginal && <p className="text-xs text-zinc-500">{item.originalTitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400">
          {item.imdbScore && <span className="text-amber-300">★ {item.imdbScore.toFixed(1)}</span>}
          {item.year && <span>{item.year}</span>}
          {item.genres.length > 0 && <span className="truncate">{item.genres.slice(0, 3).join(' · ')}</span>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {item.matchedProviders.map((id) => {
            const p = providerById(id)
            if (!p) return null
            return (
              <span key={id} className="flex items-center gap-1.5 rounded-full bg-zinc-800 pl-0.5 pr-2.5 py-0.5 text-[11px] text-zinc-200">
                <img src={p.icon} alt="" className="w-5 h-5 rounded-full" />
                {p.name}
              </span>
            )
          })}
        </div>
        {item.reason && <p className="text-sm text-zinc-200 leading-snug">💡 {item.reason}</p>}
        {item.description && <p className="text-xs text-zinc-500 leading-relaxed line-clamp-3">{item.description}</p>}
        <div className="flex gap-2 mt-auto pt-1">
          <button type="button" onClick={onWatched} className="text-xs px-3 py-1.5 rounded-lg border border-zinc-700 text-zinc-300 hover:border-emerald-400 hover:text-emerald-300">
            ✓ Já assisti
          </button>
          <button type="button" onClick={onDismiss} className="text-xs px-3 py-1.5 rounded-lg border border-zinc-800 text-zinc-500 hover:border-zinc-600 hover:text-zinc-300">
            Não curti
          </button>
        </div>
      </div>
    </article>
  )
}
