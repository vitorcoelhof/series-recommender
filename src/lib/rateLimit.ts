import { headers } from 'next/headers'
import { kvIncr } from './kv'

/**
 * Limite simples por IP em janela fixa. Usa o Redis quando existe (vale entre instâncias)
 * e um contador em memória como fallback (dev / sem Redis).
 */
const memory = new Map<string, { count: number; resetAt: number }>()

export class RateLimitError extends Error {
  constructor() {
    super('Muitas tentativas em pouco tempo. Espera um minutinho e tenta de novo.')
    this.name = 'RateLimitError'
  }
}

export async function clientIp(): Promise<string> {
  const h = await headers()
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'local'
}

/** Retorna true se ainda está dentro do limite. */
export async function allow(bucket: string, ip: string, limit: number, windowSec: number): Promise<boolean> {
  const windowId = Math.floor(Date.now() / 1000 / windowSec)
  const key = `rl:${bucket}:${ip}:${windowId}`
  try {
    const n = await kvIncr(key, windowSec)
    if (n !== null) return n <= limit
  } catch {
    /* Redis fora do ar: cai para memória */
  }
  const now = Date.now()
  const cur = memory.get(key)
  if (!cur || cur.resetAt < now) {
    memory.set(key, { count: 1, resetAt: now + windowSec * 1000 })
    if (memory.size > 5000) for (const [k, v] of memory) if (v.resetAt < now) memory.delete(k)
    return true
  }
  cur.count++
  return cur.count <= limit
}

/** Lança RateLimitError quando estoura o limite. */
export async function enforce(bucket: string, limit: number, windowSec: number): Promise<void> {
  if (!(await allow(bucket, await clientIp(), limit, windowSec))) throw new RateLimitError()
}
