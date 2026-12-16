'use client'

/* eslint-disable @next/next/no-img-element */
import { providerById } from '@/lib/providers'
import type { SeasonAlert } from '@/lib/seasons'
import { Poster } from './Poster'

interface Props {
  alerts: SeasonAlert[]
  myProviders: string[]
  onAck: (alert: SeasonAlert) => void
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')
}

function daysUntil(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  const target = new Date(y, m - 1, d).getTime()
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  return Math.round((target - today) / 86_400_000)
}

function message(a: SeasonAlert): string {
  if (a.kind === 'new') {
    return a.from === a.to ? `Temporada ${a.to} disponível` : `Temporadas ${a.from} a ${a.to} disponíveis`
  }
  const n = daysUntil(a.date)
  const when = n <= 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`
  return `Temporada ${a.season} estreia ${formatDate(a.date)} (${when})`
}

export function SeasonAlerts({ alerts, myProviders, onAck }: Props) {
  if (alerts.length === 0) return null
  return (
    <section className="bg-amber-400/5 border border-amber-400/30 rounded-2xl p-4 sm:p-5 space-y-3">
      <h2 className="text-base font-semibold text-amber-200">🔔 Novidades na sua lista</h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {alerts.map((a) => {
          const providers = [...a.providers].sort((x, y) => Number(myProviders.includes(y)) - Number(myProviders.includes(x)))
          return (
            <li key={`${a.kind}:${a.show.id}`} className="flex items-center gap-3 bg-zinc-900/80 border border-zinc-800 rounded-xl p-2.5">
              <Poster src={a.show.poster} title={a.show.title} className="w-10 h-[60px] rounded flex-shrink-0 text-xs" />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-white font-medium truncate">{a.show.title}</p>
                <p className={`text-xs ${a.kind === 'new' ? 'text-emerald-300' : 'text-amber-300'}`}>{message(a)}</p>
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
                className="text-xs px-2.5 py-1.5 rounded-lg border border-zinc-700 text-zinc-300 hover:border-zinc-500 flex-shrink-0"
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
