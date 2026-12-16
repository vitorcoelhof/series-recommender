'use client'

import type { WatchedShow } from '@/lib/types'
import { Poster } from './Poster'

export type { BasisMode } from '@/lib/types'
import type { BasisMode } from '@/lib/types'

interface Props {
  mode: BasisMode
  onModeChange: (m: BasisMode) => void
  watched: WatchedShow[]
  selected: string[]
  onToggle: (id: string) => void
}

export function BasisPicker({ mode, onModeChange, watched, selected, onToggle }: Props) {
  const options: { id: BasisMode; label: string; hint: string }[] = [
    { id: 'all', label: 'Todas que já vi', hint: `Usa as ${watched.length} séries da sua lista` },
    { id: 'some', label: 'Só algumas', hint: 'Escolha as que estão no clima de agora' },
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-950 border border-zinc-800 rounded-xl">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onModeChange(o.id)}
            aria-pressed={mode === o.id}
            className={`rounded-lg px-3 py-2.5 text-left transition
              ${mode === o.id ? 'bg-emerald-400/15 ring-1 ring-emerald-400 text-white' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900'}`}
          >
            <span className="block text-sm font-medium">{o.label}</span>
            <span className="block text-[11px] text-zinc-500 leading-tight mt-0.5">{o.hint}</span>
          </button>
        ))}
      </div>

      {mode === 'some' && (
        <div className="space-y-2">
          <p className="text-xs text-zinc-400">
            {selected.length === 0
              ? 'Toque nas séries que devem guiar a recomendação:'
              : `${selected.length} selecionada${selected.length !== 1 ? 's' : ''}`}
          </p>
          <div className="flex flex-wrap gap-2 max-h-72 overflow-y-auto pr-1">
            {watched.map((w) => {
              const on = selected.includes(w.id)
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onToggle(w.id)}
                  aria-pressed={on}
                  className={`flex items-center gap-2 rounded-full border pl-1 pr-3 py-1 text-xs transition
                    ${on ? 'border-emerald-400 bg-emerald-400/15 text-white' : 'border-zinc-700 text-zinc-400 hover:border-zinc-500'}`}
                >
                  <Poster src={w.poster} title={w.title} className="w-6 h-6 rounded-full text-[9px]" />
                  {w.title}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
