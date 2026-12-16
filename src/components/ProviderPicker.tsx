'use client'

import { PROVIDERS } from '@/lib/providers'

interface Props {
  selected: string[]
  onToggle: (id: string) => void
}

export function ProviderPicker({ selected, onToggle }: Props) {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-3">
      {PROVIDERS.map((p) => {
        const on = selected.includes(p.id)
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onToggle(p.id)}
            aria-pressed={on}
            className={`relative flex flex-col items-center gap-2 rounded-xl border p-3 transition text-center
              ${on ? 'border-emerald-400 bg-emerald-400/10' : 'border-zinc-800 bg-zinc-900 hover:border-zinc-600 opacity-70 hover:opacity-100'}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.icon} alt="" className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg" loading="lazy" />
            <span className="text-xs sm:text-sm text-zinc-200 leading-tight">{p.name}</span>
            {on && (
              <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-emerald-400 text-black text-xs font-bold flex items-center justify-center">
                ✓
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
