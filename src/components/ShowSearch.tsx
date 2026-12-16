'use client'

import { useEffect, useRef, useState } from 'react'
import type { Show } from '@/lib/justwatch'
import type { WatchedShow } from '@/lib/types'
import { Poster } from './Poster'

interface Props {
  watchedIds: Set<string>
  onAdd: (show: WatchedShow) => void
}

export function ShowSearch({ watchedIds, onAdd }: Props) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Show[]>([])
  /** query cuja resposta está em `results` */
  const [resultsFor, setResultsFor] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) return
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        setResults(await res.json())
      } catch {
        if (ctrl.signal.aborted) return
        setResults([])
      }
      setResultsFor(q)
      setActive(0)
    }, 250)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [query])

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  function add(show: Show) {
    onAdd({ id: show.id, title: show.title, originalTitle: show.originalTitle, year: show.year, poster: show.poster })
    setQuery('')
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (loading || !results.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    if (e.key === 'Enter') {
      e.preventDefault()
      const s = results[active]
      if (s && !watchedIds.has(s.id)) add(s)
    }
    if (e.key === 'Escape') setOpen(false)
  }

  const showDropdown = open && query.trim().length >= 2
  const loading = resultsFor !== query.trim()

  return (
    <div ref={boxRef} className="relative">
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">🔍</span>
        <input
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Buscar série que você já viu (ex.: Succession, Pinguim...)"
          className="w-full bg-zinc-950 border border-zinc-700 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400"
        />
      </div>

      {showDropdown && (
        <div className="absolute z-20 mt-2 w-full bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl overflow-hidden">
          {loading && <p className="px-4 py-3 text-sm text-zinc-500">Buscando...</p>}
          {!loading && results.length === 0 && <p className="px-4 py-3 text-sm text-zinc-500">Nada encontrado</p>}
          <ul className={`max-h-80 overflow-y-auto ${loading ? 'hidden' : ''}`}>
            {results.map((s, i) => {
              const already = watchedIds.has(s.id)
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    disabled={already}
                    onClick={() => add(s)}
                    onMouseEnter={() => setActive(i)}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-left transition
                      ${i === active ? 'bg-zinc-800' : ''} ${already ? 'opacity-50 cursor-default' : ''}`}
                  >
                    <Poster src={s.poster} title={s.title} className="w-9 h-[54px] rounded flex-shrink-0 text-xs" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-white truncate">{s.title}</p>
                      <p className="text-xs text-zinc-500 truncate">
                        {[s.year, s.originalTitle !== s.title ? s.originalTitle : null].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <span className={`text-xs flex-shrink-0 ${already ? 'text-emerald-400' : 'text-zinc-400'}`}>
                      {already ? '✓ na lista' : '+ adicionar'}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
