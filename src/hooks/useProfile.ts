'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { getProfileStore } from '@/lib/profileStore'

/**
 * Perfil do usuário. Sem `slug`: salvo só no navegador.
 * Com `slug` (ex.: "vitor"): sincronizado com a nuvem, edição liberada por PIN.
 */
export function useProfile(slug: string | null, seedList?: string) {
  const store = getProfileStore(slug, seedList)
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot)
  useEffect(() => store.start(), [store])
  return { ...snap, update: store.update, unlock: store.unlock, lock: store.lock, retry: store.retry }
}
