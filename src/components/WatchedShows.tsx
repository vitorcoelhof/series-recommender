'use client'

import { useId, useMemo, useState } from 'react'
import { ClipboardPaste, Loader2, Tv, X } from 'lucide-react'
import { importListAction } from '@/app/actions/importList'
import type { WatchedShow } from '@/lib/types'
import { ConfirmDialog } from './ConfirmDialog'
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
  const [importMsg, setImportMsg] = useState<{ text: string; error: boolean } | null>(null)
  const [filter, setFilter] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const [announce, setAnnounce] = useState('')
  const textareaId = useId()
  const filterId = useId()
  const importPanelId = useId()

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
      const { found, notFound, error } = await importListAction(raw)
      if (error) { setImportMsg({ text: error, error: true }); return }
      const fresh = found.filter((f) => !watchedIds.has(f.id))
      onAdd(fresh)
      setImportMsg({
        text:
          `${fresh.length} adicionada${fresh.length !== 1 ? 's' : ''}` +
          (notFound.length ? ` · não encontrei: ${notFound.join(', ')}` : ''),
        error: false,
      })
      setRaw('')
      if (!notFound.length) setShowImport(false)
    } catch {
      setImportMsg({ text: 'Falhou ao importar. Tenta de novo.', error: true })
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="space-y-4">
      <ShowSearch watchedIds={watchedIds} onAdd={(s) => onAdd([s])} />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <button
          type="button"
          aria-expanded={showImport}
          aria-controls={importPanelId}
          onClick={() => setShowImport((v) => !v)}
          className="flex min-h-11 items-center gap-1.5 text-text-muted underline-offset-4 hover:text-text-primary hover:underline md:min-h-9"
        >
          <ClipboardPaste aria-hidden="true" className="size-4" />
          {showImport ? 'Fechar importação' : 'Colar uma lista de uma vez'}
        </button>
        {watched.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="min-h-11 text-text-muted hover:text-danger-text md:min-h-9"
          >
            Limpar lista
          </button>
        )}
      </div>

      {showImport && (
        <div id={importPanelId} className="space-y-2">
          <label htmlFor={textareaId} className="block text-sm text-text-secondary">
            Lista de séries, uma por linha
          </label>
          <textarea
            id={textareaId}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            rows={6}
            placeholder={'1. Breaking Bad\n2. Dark\n3. Pinguim'}
            className="w-full resize-y rounded-md border border-border-strong bg-bg p-3 font-mono text-base text-text-primary placeholder:text-text-subtle focus-visible:border-accent sm:text-sm"
          />
          <button
            type="button"
            disabled={!raw.trim() || importing}
            onClick={handleImport}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-border-strong py-2.5 text-sm text-text-secondary hover:border-zinc-500 disabled:text-text-disabled disabled:hover:border-border-strong"
          >
            {importing && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
            {importing ? 'Procurando as séries...' : 'Importar lista'}
          </button>
        </div>
      )}
      <p role={importMsg?.error ? 'alert' : 'status'} className={`text-sm ${importMsg?.error ? 'text-danger-text' : 'text-text-muted'} ${importMsg ? '' : 'sr-only'}`}>
        {importMsg?.text ?? announce}
      </p>

      {watched.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-border py-10 text-center">
          <Tv aria-hidden="true" strokeWidth={1.75} className="size-6 text-text-subtle" />
          <p className="text-sm text-text-muted">Nenhuma série ainda. Busque acima ou cole sua lista.</p>
        </div>
      ) : (
        <>
          {watched.length > 12 && (
            <div>
              <label htmlFor={filterId} className="sr-only">Filtrar séries da lista</label>
              <input
                id={filterId}
                type="search"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder={`Filtrar ${watched.length} séries...`}
                className="w-full border-b border-border-strong bg-transparent px-1 py-1.5 text-base text-text-secondary placeholder:text-text-subtle focus-visible:border-accent sm:w-64 sm:text-sm"
              />
            </div>
          )}
          {visible.length === 0 ? (
            <p className="py-6 text-center text-sm text-text-muted">Nenhuma série da lista bate com “{filter}”.</p>
          ) : (
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
              {visible.map((w) => (
                <li key={w.id} className="relative">
                  <Poster src={w.poster} title={w.title} decorative className="aspect-[2/3] w-full rounded-sm text-sm" />
                  <p className="mt-1 line-clamp-2 text-xs leading-tight text-text-muted">{w.title}</p>
                  <button
                    type="button"
                    onClick={() => { onRemove(w.id); setAnnounce(`${w.title} removida da lista`) }}
                    aria-label={`Remover ${w.title}`}
                    className="absolute right-0 top-0 flex size-11 items-start justify-end p-1.5 opacity-90 transition hover:opacity-100 focus-visible:opacity-100 md:size-8 md:p-1 md:opacity-60"
                  >
                    <span className="flex size-6 items-center justify-center rounded-full bg-black/80 text-text-secondary hover:bg-danger hover:text-white">
                      <X aria-hidden="true" className="size-4" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {confirmClear && (
        <ConfirmDialog
          title="Remover todas as séries?"
          description={`Isso apaga as ${watched.length} séries da sua lista. Não dá para desfazer.`}
          confirmLabel="Remover tudo"
          onCancel={() => setConfirmClear(false)}
          onConfirm={() => { onClear(); setConfirmClear(false); setAnnounce('Lista removida') }}
        />
      )}
    </div>
  )
}
