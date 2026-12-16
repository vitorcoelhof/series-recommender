'use client'

import { useState } from 'react'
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
  const label: Record<SyncStatus, string> = {
    idle: '',
    loading: 'Carregando da nuvem...',
    saved: '☁️ Salvo na nuvem',
    saving: 'Salvando...',
    locked: '🔒 Mudanças não salvas na nuvem',
    error: '⚠️ Não consegui salvar',
    offline: 'Nuvem não configurada — salvando só neste navegador',
  }

  return (
    <div
      className={`rounded-xl border px-3 py-2 text-xs flex flex-wrap items-center gap-x-3 gap-y-2
        ${pendingLocked ? 'border-amber-400/40 bg-amber-400/10 text-amber-200' : 'border-zinc-800 text-zinc-400'}`}
    >
      <span>{label[status]}</span>
      {!unlocked && status !== 'offline' && !askPin && (
        <button type="button" onClick={() => setAskPin(true)} className="underline underline-offset-4 hover:text-white">
          {pendingLocked ? 'Digite o PIN pra salvar' : '🔒 Desbloquear edição'}
        </button>
      )}
      {status === 'error' && (
        <button type="button" onClick={onRetry} className="underline underline-offset-4 hover:text-white">
          Tentar de novo
        </button>
      )}
      {unlocked && status !== 'offline' && (
        <button type="button" onClick={onLock} className="ml-auto text-zinc-600 hover:text-zinc-300">
          Bloquear
        </button>
      )}
      {askPin && (
        <form onSubmit={submit} className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="password"
            autoFocus
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="PIN"
            autoComplete="current-password"
            className="w-32 bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-white focus:outline-none focus:border-emerald-400"
          />
          <button type="submit" disabled={!pin || checking} className="px-3 py-1 rounded-lg bg-white text-black font-medium disabled:opacity-40">
            {checking ? '...' : 'Liberar'}
          </button>
          <button type="button" onClick={() => { setAskPin(false); setWrong(false) }} className="text-zinc-500 hover:text-zinc-300">
            cancelar
          </button>
          {wrong && <span className="text-red-400">PIN errado</span>}
        </form>
      )}
    </div>
  )
}
