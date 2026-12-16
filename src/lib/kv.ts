import { promises as fs } from 'fs'
import path from 'path'
import { Redis } from '@upstash/redis'

/**
 * Armazenamento chave-valor.
 * - Produção: Upstash Redis (integração da Vercel cria KV_REST_API_URL/TOKEN ou UPSTASH_REDIS_REST_URL/TOKEN).
 * - Dev sem Redis: arquivo .data/kv.json (só para testar localmente).
 */
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
const redis = url && token ? new Redis({ url, token }) : null
const devFile = process.env.NODE_ENV === 'development' && !redis ? path.join(process.cwd(), '.data', 'kv.json') : null

export const kvConfigured = !!redis || !!devFile

async function readDev(): Promise<Record<string, unknown>> {
  try {
    return JSON.parse(await fs.readFile(devFile!, 'utf8'))
  } catch {
    return {}
  }
}

export async function kvGet<T>(key: string): Promise<T | null> {
  if (redis) return (await redis.get<T>(key)) ?? null
  if (devFile) return ((await readDev())[key] as T) ?? null
  throw new Error('KV não configurado')
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  if (redis) { await redis.set(key, value); return }
  if (devFile) {
    const data = await readDev()
    data[key] = value
    await fs.mkdir(path.dirname(devFile), { recursive: true })
    await fs.writeFile(devFile, JSON.stringify(data))
    return
  }
  throw new Error('KV não configurado')
}

/** Incrementa um contador com expiração. Retorna null quando não há Redis. */
export async function kvIncr(key: string, ttlSec: number): Promise<number | null> {
  if (!redis) return null
  const n = await redis.incr(key)
  if (n === 1) await redis.expire(key, ttlSec)
  return n
}
