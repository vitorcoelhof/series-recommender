'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Check, Loader2, Plus, Search } from 'lucide-react'
import type { Show } from '@/lib/justwatch'
import type { WatchedShow } from '@/lib/types'
import { Poster } from './Poster'

interface Props {
  watchedIds: Set<string>
  onAdd: (show: WatchedShow) => void
}

/** Autocomplete acessível (padrão ARIA combobox + listbox) que busca no JustWatch. */
export function ShowSearch({ watchedIds, onAdd }: Props) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Show[]>([])
  /** query cuja resposta está em `results` */
  const [resultsFor, setResultsFor] = useState('')
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const boxRef = useRef<HTMLDivElement>(null)
  const inputId = useId()
  const listId = useId()
  const optionId = (i: number) => `${listId}-opt-${i}`

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) return
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      let next: Show[] = []
      let error = false
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        const data: unknown = res.ok ? await res.json() : null
        if (Array.isArray(data)) next = data as Show[]
        else error = true
      } catch {
        if (ctrl.signal.aborted) return
        error = true
      }
      setResults(next)
      setFailed(error)
      setResultsFor(q)
      setActive(0)
    }, 250)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [query])

  useEffect(() => {
    function onPointerDown(e: MouseEvent) {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [])

  const q = query.trim()
  const loading = q.length >= 2 && resultsFor !== q
  const expanded = open && q.length >= 2
  const showOptions = expanded && !loading && results.length > 0

  function add(show: Show) {
    if (watchedIds.has(show.id)) return
    onAdd({ id: show.id, title: show.title, originalTitle: show.originalTitle, year: show.year, poster: show.poster })
    setQuery('')
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') { setOpen(false); return }
    if (!showOptions) {
      if (e.key === 'ArrowDown' && q.length >= 2) setOpen(true)
      return
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    if (e.key === 'Enter') {
      e.preventDefault()
      const s = results[active]
      if (s) add(s)
    }
  }

  useEffect(() => {
    if (showOptions) document.getElementById(optionId(active))?.scrollIntoView?.({ block: 'nearest' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, showOptions])

  return (
    <div ref={boxRef} className="relative">
      <label htmlFor={inputId} className="sr-only">Buscar série que você já viu</label>
      <div className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-subtle" />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-activedescendant={showOptions ? optionId(active) : undefined}
          autoComplete="off"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Ex.: Succession, Pinguim..."
          className="w-full rounded-md border border-border-strong bg-bg py-3 pl-10 pr-4 text-base text-text-primary placeholder:text-text-subtle focus-visible:border-accent sm:text-sm"
        />
      </div>

      {expanded && (
        <div className="absolute z-20 mt-2 w-full overflow-hidden rounded-md border border-border-strong bg-surface-raised shadow-2xl">
          <div role="status" aria-live="polite" className={loading || results.length === 0 ? 'px-4 py-3 text-sm text-text-muted' : 'sr-only'}>
            {loading ? (
              <span className="flex items-center gap-2"><Loader2 aria-hidden="true" className="size-4 animate-spin" />Buscando…</span>
            ) : results.length === 0 ? (
              failed ? 'Nada encontrado (a busca falhou, tenta de novo)' : 'Nada encontrado'
            ) : (
              `${results.length} sugest${results.length === 1 ? 'ão' : 'ões'}`
            )}
          </div>
          <ul id={listId} role="listbox" aria-label="Sugestões" hidden={!showOptions} className="max-h-80 overflow-y-auto">
            {showOptions && results.map((s, i) => {
              const already = watchedIds.has(s.id)
              return (
                <li
                  key={s.id}
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === active}
                  aria-disabled={already || undefined}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => add(s)}
                  onMouseEnter={() => setActive(i)}
                  className={`flex items-center gap-3 px-3 py-2 ${i === active ? 'bg-zinc-800' : ''} ${already ? 'cursor-default opacity-60' : 'cursor-pointer'}`}
                >
                  <Poster src={s.poster} title={s.title} decorative className="h-[54px] w-9 shrink-0 rounded text-xs" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-text-primary">{s.title}</p>
                    <p className="truncate text-xs text-text-muted">
                      {[s.year, s.originalTitle !== s.title ? s.originalTitle : null].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <span className={`flex shrink-0 items-center gap-1 text-xs ${already ? 'text-accent' : 'text-text-muted'}`}>
                    {already ? <Check aria-hidden="true" className="size-4" /> : <Plus aria-hidden="true" className="size-4" />}
                    {already ? 'na lista' : 'adicionar'}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
