'use client'

import { useState } from 'react'
import { Cloud, CloudOff, Loader2, Lock, TriangleAlert } from 'lucide-react'
import type { SyncStatus } from '@/lib/profileStore'

interface Props {
  status: SyncStatus
  unlocked: boolean
  onUnlock: (pin: string) => Promise<boolean>
  onLock: () => void
  onRetry: () => void
}

/** Status da lista na nuvem + desbloqueio por PIN. */
export function SyncBar({ status, unlocked, onUnlock, onLock, onRetry }: Props) {
  const [askPin, setAskPin] = useState(false)
  const [pin, setPin] = useState('')
  const [checking, setChecking] = useState(false)
  const [wrong, setWrong] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setChecking(true)
    setWrong(false)
    const ok = await onUnlock(pin)
    setChecking(false)
    if (ok) { setAskPin(false); setPin('') } else setWrong(true)
  }

  const pendingLocked = status === 'locked' && !unlocked
  const label: Record<SyncStatus, React.ReactNode> = {
    idle: '',
    loading: <><Loader2 aria-hidden="true" className="size-4 animate-spin" />Carregando da nuvem...</>,
    saved: <><Cloud aria-hidden="true" className="size-4" />Salvo na nuvem</>,
    saving: <><Loader2 aria-hidden="true" className="size-4 animate-spin" />Salvando...</>,
    locked: <><Lock aria-hidden="true" className="size-4" />Mudanças não salvas na nuvem</>,
    error: <><TriangleAlert aria-hidden="true" className="size-4 text-warning" />Não consegui salvar</>,
    offline: <><CloudOff aria-hidden="true" className="size-4" />Nuvem não configurada — salvando só neste navegador</>,
  }

  return (
    <div
      className={`rounded-xl border px-3 py-2 text-xs flex flex-wrap items-center gap-x-3 gap-y-2
        ${pendingLocked ? 'border-warning/40 bg-warning-soft text-warning' : 'border-border text-text-muted'}`}
    >
      <span role="status" className="flex items-center gap-1.5">{label[status]}</span>
      {!unlocked && status !== 'offline' && !askPin && (
        <button type="button" onClick={() => setAskPin(true)} className="underline underline-offset-4 hover:text-text-primary">
          {pendingLocked ? 'Digite o PIN pra salvar' : 'Desbloquear edição'}
        </button>
      )}
      {status === 'error' && (
        <button type="button" onClick={onRetry} className="underline underline-offset-4 hover:text-text-primary">
          Tentar de novo
        </button>
      )}
      {unlocked && status !== 'offline' && (
        <button type="button" onClick={onLock} className="ml-auto text-text-muted hover:text-text-primary">
          Bloquear
        </button>
      )}
      {askPin && (
        <form onSubmit={submit} className="flex items-center gap-2 w-full sm:w-auto">
          <label htmlFor="sync-pin" className="sr-only">PIN de edição</label>
          <input
            id="sync-pin"
            type="password"
            autoFocus
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="PIN"
            autoComplete="current-password"
            className="w-32 bg-bg border border-border-strong rounded-sm px-2 py-1 text-base sm:text-sm text-text-primary focus-visible:border-accent"
          />
          <button type="submit" disabled={!pin || checking} className="px-3 py-1 rounded-lg bg-white text-black font-medium disabled:opacity-40">
            {checking ? '...' : 'Liberar'}
          </button>
          <button type="button" onClick={() => { setAskPin(false); setWrong(false) }} className="text-text-muted hover:text-text-primary">
            cancelar
          </button>
          {wrong && <span role="alert" className="text-danger-text">PIN errado</span>}
        </form>
      )}
    </div>
  )
}
