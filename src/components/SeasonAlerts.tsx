'use client'

/* eslint-disable @next/next/no-img-element */
import { BellRing } from 'lucide-react'
import { formatDay, relativeDays } from '@/lib/dates'
import { providerById } from '@/lib/providers'
import type { SeasonAlert } from '@/lib/seasons'
import { Poster } from './Poster'

interface Props {
  alerts: SeasonAlert[]
  myProviders: string[]
  onAck: (alert: SeasonAlert) => void
}

function message(a: SeasonAlert): string {
  if (a.kind === 'new') {
    return a.from === a.to ? `Temporada ${a.to} disponível` : `Temporadas ${a.from} a ${a.to} disponíveis`
  }
  return `Temporada ${a.season} estreia ${formatDay(a.date)} (${relativeDays(a.date)})`
}

export function SeasonAlerts({ alerts, myProviders, onAck }: Props) {
  if (alerts.length === 0) return null
  return (
    <section aria-labelledby="season-alerts-title" className="bg-warning-soft/40 border border-warning/30 rounded-lg p-4 sm:p-5 space-y-3">
      <h2 id="season-alerts-title" className="flex items-center gap-2 text-base font-semibold text-warning">
        <BellRing aria-hidden="true" className="size-5" /> Novidades na sua lista
      </h2>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {alerts.map((a) => {
          const providers = [...a.providers].sort((x, y) => Number(myProviders.includes(y)) - Number(myProviders.includes(x)))
          return (
            <li key={`${a.kind}:${a.show.id}`} className="min-w-0 flex items-center gap-3 bg-surface/80 border border-border rounded-md p-2.5">
              <Poster src={a.show.poster} title={a.show.title} decorative className="w-10 h-[60px] rounded flex-shrink-0 text-xs" />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-text-primary font-medium line-clamp-2 break-words" title={a.show.title}>{a.show.title}</p>
                <p className={`text-xs ${a.kind === 'new' ? 'text-accent' : 'text-warning'}`}>{message(a)}</p>
                {providers.length > 0 && (
                  <div className="flex gap-1 mt-1">
                    {providers.slice(0, 4).map((id) => {
                      const p = providerById(id)
                      return p ? (
                        <img
                          key={id}
                          src={p.icon}
                          alt={p.name}
                          title={p.name}
                          className={`w-5 h-5 rounded ${myProviders.includes(id) ? '' : 'opacity-40 grayscale'}`}
                        />
                      ) : null
                    })}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => onAck(a)}
                aria-label={`Ok, dispensar aviso de ${a.show.title}`}
                className="min-h-11 md:min-h-9 text-xs px-3 rounded-sm border border-border-strong text-text-secondary hover:border-zinc-500 flex-shrink-0"
              >
                Ok
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
