'use client'

import { useMemo, useState } from 'react'
import { importListAction } from '@/app/actions/importList'
import type { WatchedShow } from '@/lib/types'
import { Poster } from './Poster'
import { ShowSearch } from './ShowSearch'

interface Props {
  watched: WatchedShow[]
  onAdd: (shows: WatchedShow[]) => void
  onRemove: (id: string) => void
  onClear: () => void
}

export function WatchedShows({ watched, onAdd, onRemove, onClear }: Props) {
  const [showImport, setShowImport] = useState(false)
  const [raw, setRaw] = useState('')
  const [importing, setImporting] = useState(false)
  const [importMsg, setImportMsg] = useState<string | null>(null)
  const [filter, setFilter] = useState('')

  const watchedIds = useMemo(() => new Set(watched.map((w) => w.id)), [watched])
  const visible = useMemo(() => {
    const f = filter.trim().toLowerCase()
    if (!f) return watched
    return watched.filter((w) => w.title.toLowerCase().includes(f) || w.originalTitle.toLowerCase().includes(f))
  }, [watched, filter])

  async function handleImport() {
    setImporting(true)
    setImportMsg(null)
    try {
      const { found, notFound } = await importListAction(raw)
      const fresh = found.filter((f) => !watchedIds.has(f.id))
      onAdd(fresh)
      setImportMsg(
        `${fresh.length} adicionada${fresh.length !== 1 ? 's' : ''}` +
          (notFound.length ? ` · não encontrei: ${notFound.join(', ')}` : '')
      )
      setRaw('')
      if (!notFound.length) setShowImport(false)
    } catch {
      setImportMsg('Falhou ao importar. Tenta de novo.')
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="space-y-4">
      <ShowSearch watchedIds={watchedIds} onAdd={(s) => onAdd([s])} />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <button type="button" onClick={() => setShowImport((v) => !v)} className="text-zinc-400 hover:text-white underline-offset-4 hover:underline">
          {showImport ? 'Fechar importação' : '📋 Colar uma lista de uma vez'}
        </button>
        {watched.length > 0 && (
          <button
            type="button"
            onClick={() => { if (confirm('Remover todas as séries da lista?')) onClear() }}
            className="text-zinc-600 hover:text-red-400"
          >
            Limpar lista
          </button>
        )}
      </div>

      {showImport && (
        <div className="space-y-2">
          <textarea
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            rows={6}
            placeholder={'Uma série por linha (numerada ou não):\n1. Breaking Bad\n2. Dark\n3. Pinguim'}
            className="w-full bg-zinc-950 border border-zinc-700 rounded-xl p-3 text-sm text-white font-mono placeholder:text-zinc-600 focus:outline-none focus:border-emerald-400 resize-y"
          />
          <button
            type="button"
            disabled={!raw.trim() || importing}
            onClick={handleImport}
            className="w-full py-2.5 rounded-xl border border-zinc-600 text-sm text-zinc-200 hover:border-zinc-400 disabled:opacity-40"
          >
            {importing ? 'Procurando as séries...' : 'Importar lista'}
          </button>
        </div>
      )}
      {importMsg && <p className="text-xs text-zinc-400">{importMsg}</p>}

      {watched.length === 0 ? (
        <p className="text-sm text-zinc-500 text-center py-6 border border-dashed border-zinc-800 rounded-xl">
          Nenhuma série ainda. Busque acima ou cole sua lista.
        </p>
      ) : (
        <>
          {watched.length > 12 && (
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={`Filtrar ${watched.length} séries...`}
              className="w-full sm:w-64 bg-transparent border-b border-zinc-800 px-1 py-1.5 text-xs text-zinc-300 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
            />
          )}
          <ul className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2 sm:gap-3">
            {visible.map((w) => (
              <li key={w.id} className="group relative">
                <Poster src={w.poster} title={w.title} className="w-full aspect-[2/3] rounded-lg text-sm" />
                <p className="mt-1 text-[11px] leading-tight text-zinc-400 line-clamp-2">{w.title}</p>
                <button
                  type="button"
                  onClick={() => onRemove(w.id)}
                  aria-label={`Remover ${w.title}`}
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/80 text-zinc-300 text-xs
                    sm:opacity-0 sm:group-hover:opacity-100 hover:bg-red-500 hover:text-white transition"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
