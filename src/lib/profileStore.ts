'use client'

import { importListAction } from '@/app/actions/importList'
import { EMPTY_PROFILE, sanitizeProfile, type Profile } from './types'

/**
 * idle     → só navegador (sem nuvem)
 * loading  → buscando da nuvem
 * saved    → nuvem em dia
 * saving   → enviando
 * locked   → há mudanças que só vão pra nuvem depois do PIN
 * error    → falhou ao salvar (tenta de novo na próxima mudança)
 * offline  → nuvem não configurada no servidor; salvando só no navegador
 */
export type SyncStatus = 'idle' | 'loading' | 'saved' | 'saving' | 'locked' | 'error' | 'offline'

export interface ProfileSnapshot {
  profile: Profile
  ready: boolean
  status: SyncStatus
  cloud: boolean
  unlocked: boolean
  seeding: boolean
}

const SERVER_SNAPSHOT: ProfileSnapshot = {
  profile: EMPTY_PROFILE,
  ready: false,
  status: 'idle',
  cloud: false,
  unlocked: false,
  seeding: false,
}

function lsGet(key: string): string | null {
  try { return window.localStorage.getItem(key) } catch { return null }
}
function lsSet(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch { /* storage indisponível */ }
}

class ProfileStore {
  private snap: ProfileSnapshot = SERVER_SNAPSHOT
  private listeners = new Set<() => void>()
  private started = false
  private dirty = false
  private saveTimer: ReturnType<typeof setTimeout> | null = null
  private pin: string | null = null

  constructor(private slug: string | null, private seedList?: string) {}

  private get cacheKey() { return this.slug ? `sr:profile:${this.slug}` : 'sr:profile' }
  private get pinKey() { return `sr:pin:${this.slug}` }
  private get dirtyKey() { return `sr:dirty:${this.slug}` }

  subscribe = (l: () => void) => {
    this.listeners.add(l)
    return () => { this.listeners.delete(l) }
  }
  getSnapshot = () => this.snap
  getServerSnapshot = () => SERVER_SNAPSHOT

  private set(partial: Partial<ProfileSnapshot>) {
    this.snap = { ...this.snap, ...partial }
    this.listeners.forEach((l) => l())
  }

  private readCache(): Profile | null {
    const raw = lsGet(this.cacheKey)
    if (!raw) return null
    try { return sanitizeProfile(JSON.parse(raw)) } catch { return null }
  }

  start() {
    if (this.started) return
    this.started = true
    const cached = this.readCache()
    this.pin = this.slug ? lsGet(this.pinKey) : null
    this.dirty = this.slug ? lsGet(this.dirtyKey) === '1' : false
    this.set({
      profile: cached ?? EMPTY_PROFILE,
      ready: !this.slug || !!cached,
      cloud: !!this.slug,
      unlocked: !!this.pin,
      status: this.slug ? 'loading' : 'idle',
    })
    if (this.slug) {
      void this.pull(true)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && !this.dirty) void this.pull(false)
      })
    }
  }

  /** Busca a versão da nuvem. No primeiro load, decide entre nuvem / cache / lista-semente. */
  private async pull(initial: boolean) {
    try {
      const res = await fetch(`/api/profile/${this.slug}`, { cache: 'no-store' })
      const data = await res.json()
      if (!data.configured) {
        this.set({ cloud: false, status: 'offline' })
        if (initial && this.snap.profile.watched.length === 0) await this.seed()
        this.set({ ready: true })
        return
      }
      const remote = sanitizeProfile(data.profile)
      if (remote && !this.dirty) {
        this.set({ profile: remote, ready: true, status: 'saved' })
        lsSet(this.cacheKey, JSON.stringify(remote))
        return
      }
      if (!initial) return
      // Nuvem vazia (1º uso) ou há mudanças locais pendentes: o local vence e sobe pra nuvem
      if (this.snap.profile.watched.length === 0) await this.seed()
      this.set({ ready: true })
      this.dirty = true
      lsSet(this.dirtyKey, '1')
      this.flush()
    } catch {
      this.set({ ready: true, status: this.dirty ? 'locked' : 'error' })
    }
  }

  private async seed() {
    if (!this.seedList) return
    this.set({ seeding: true })
    try {
      const { found } = await importListAction(this.seedList)
      if (this.snap.profile.watched.length === 0) {
        const profile = { ...this.snap.profile, watched: found }
        this.set({ profile })
        lsSet(this.cacheKey, JSON.stringify(profile))
      }
    } finally {
      this.set({ seeding: false })
    }
  }

  update = (fn: (p: Profile) => Profile) => {
    const profile = fn(this.snap.profile)
    if (profile === this.snap.profile) return
    this.set({ profile })
    lsSet(this.cacheKey, JSON.stringify(profile))
    if (!this.slug || !this.snap.cloud) return
    this.dirty = true
    lsSet(this.dirtyKey, '1')
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => this.flush(), 700)
    this.set({ status: this.pin ? 'saving' : 'locked' })
  }

  private async flush() {
    if (!this.slug || !this.dirty) return
    if (!this.pin) { this.set({ status: 'locked' }); return }
    this.set({ status: 'saving' })
    const sent = this.snap.profile
    try {
      const res = await fetch(`/api/profile/${this.slug}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: this.pin, profile: sent }),
      })
      if (res.status === 401) {
        this.pin = null
        lsSet(this.pinKey, null)
        this.set({ status: 'locked', unlocked: false })
        return
      }
      if (!res.ok) throw new Error(String(res.status))
      // Se mudou algo enquanto salvava, o timer já agendou outro flush
      if (this.snap.profile === sent) {
        this.dirty = false
        lsSet(this.dirtyKey, null)
        this.set({ status: 'saved' })
      }
    } catch {
      this.set({ status: 'error' })
    }
  }

  unlock = async (pin: string): Promise<boolean> => {
    const res = await fetch(`/api/profile/${this.slug}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    }).catch(() => null)
    if (!res?.ok) return false
    this.pin = pin
    lsSet(this.pinKey, pin)
    this.set({ unlocked: true })
    if (this.dirty) await this.flush()
    return true
  }

  lock = () => {
    this.pin = null
    lsSet(this.pinKey, null)
    this.set({ unlocked: false, status: this.dirty ? 'locked' : this.snap.status })
  }

  retry = () => { void this.flush() }
}

const stores = new Map<string, ProfileStore>()

export function getProfileStore(slug: string | null, seedList?: string): ProfileStore {
  const k = slug ?? '__local__'
  let s = stores.get(k)
  if (!s) {
    s = new ProfileStore(slug, seedList)
    stores.set(k, s)
  }
  return s
}
