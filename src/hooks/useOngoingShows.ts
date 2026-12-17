'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { checkOngoingAction } from '@/app/actions/ongoing'
import { ONGOING_BATCH, UNKNOWN, type OngoingInfo } from '@/lib/ongoing'
import type { WatchedShow } from '@/lib/types'

const CACHE_KEY = 'sr:ongoing:v1'
/** Status confirmado vale 3 dias; "sem informação" é tentado de novo depois de 12h. */
const TTL_MS = 3 * 24 * 60 * 60 * 1000
const TTL_UNKNOWN_MS = 12 * 60 * 60 * 1000

type Cache = Record<string, { info: OngoingInfo; at: number }>

function readCache(): Cache {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}')
    return raw && typeof raw === 'object' ? raw : {}
  } catch {
    return {}
  }
}

function writeCache(cache: Cache) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache))
  } catch {
    /* storage cheio ou bloqueado: segue sem cache */
  }
}

function fresh(entry: Cache[string] | undefined, now: number): boolean {
  if (!entry?.info?.status) return false
  const ttl = entry.info.status === 'unknown' ? TTL_UNKNOWN_MS : TTL_MS
  return now - entry.at < ttl
}

export interface OngoingState {
  infos: Record<string, OngoingInfo>
  /** Quantas séries ainda estão sendo verificadas */
  pending: number
  error: string | null
  retry: () => void
}

/**
 * Status "ainda não terminou" de todas as séries da lista.
 * Usa cache no navegador e só consulta o servidor, em lotes, o que falta ou venceu.
 */
export function useOngoingShows(watched: WatchedShow[], enabled: boolean): OngoingState {
  const [infos, setInfos] = useState<Record<string, OngoingInfo>>({})
  const [pending, setPending] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const requested = useRef(new Set<string>())
  // Só os ids importam: mudanças em outros campos da lista não refazem a consulta
  const idsKey = watched.map((w) => w.id).join('\n')

  useEffect(() => {
    if (!enabled) return
    const now = Date.now()
    const cache = readCache()
    const fromCache: Record<string, OngoingInfo> = {}
    const missing: string[] = []
    for (const id of idsKey ? idsKey.split('\n') : []) {
      if (!id.startsWith('ts')) {
        fromCache[id] = UNKNOWN // série não identificada no JustWatch
      } else if (fresh(cache[id], now)) {
        fromCache[id] = cache[id].info
      } else if (!requested.current.has(id)) {
        missing.push(id)
      }
    }
    // Sincroniza o estado com o cache do navegador (sistema externo)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInfos((prev) => ({ ...prev, ...fromCache }))
    if (missing.length === 0) return

    missing.forEach((id) => requested.current.add(id))
    setPending((n) => n + missing.length)
    setError(null)

    // Sem cancelamento: o que chegar vai para o cache mesmo se a lista mudar no meio
    ;(async () => {
      for (let i = 0; i < missing.length; i += ONGOING_BATCH) {
        const batch = missing.slice(i, i + ONGOING_BATCH)
        try {
          const returned = await checkOngoingAction(batch)
          // Id que o servidor não devolveu vira "sem informação" (tenta de novo em 12h)
          const result: Record<string, OngoingInfo> = {}
          for (const id of batch) result[id] = returned[id] ?? UNKNOWN
          const at = Date.now()
          const next = readCache()
          for (const [id, info] of Object.entries(result)) next[id] = { info, at }
          writeCache(next)
          setInfos((prev) => ({ ...prev, ...result }))
        } catch {
          batch.forEach((id) => requested.current.delete(id))
          setError('Não consegui verificar o status de algumas séries agora.')
        } finally {
          setPending((n) => Math.max(0, n - batch.length))
        }
      }
    })()
  }, [enabled, idsKey, attempt])

  const retry = useCallback(() => {
    setError(null)
    setAttempt((a) => a + 1)
  }, [])

  return { infos, pending, error, retry }
}
