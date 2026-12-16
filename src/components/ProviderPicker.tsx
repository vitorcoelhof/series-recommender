'use client'

import { Check } from 'lucide-react'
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
            className={`relative flex flex-col items-center gap-2 rounded-md border p-3 transition text-center
              ${on ? 'border-accent bg-accent-soft' : 'border-border bg-surface hover:border-border-strong hover:bg-zinc-800/70'}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.icon} alt="" className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg" loading="lazy" />
            <span className="text-xs sm:text-sm text-text-secondary leading-tight">{p.name}</span>
            {on && (
              <span aria-hidden="true" className="absolute top-1.5 right-1.5 size-5 rounded-full bg-accent text-accent-ink flex items-center justify-center">
                <Check className="size-3.5" strokeWidth={3} />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
