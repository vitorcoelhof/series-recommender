'use server'

import { enforce, RateLimitError } from '@/lib/rateLimit'
import { recommend, type RecommendInput, type RecommendResult } from '@/lib/recommender'

export type RecommendResponse = { ok: true; data: RecommendResult } | { ok: false; error: string }

const GENERIC_ERROR = 'Não consegui gerar recomendações agora. Tenta de novo em instantes.'

/** Corta entradas grandes demais: a action é pública e cada chamada custa uma ida ao Groq. */
function clampInput(input: RecommendInput): RecommendInput {
  const list = <T,>(v: unknown, max: number) => (Array.isArray(v) ? (v as T[]).slice(0, max) : [])
  return {
    watched: list<RecommendInput['watched'][number]>(input?.watched, 1000),
    basisIds: list<string>(input?.basisIds, 300),
    providers: list<string>(input?.providers, 20),
    exclude: list<string>(input?.exclude, 300),
  }
}

export async function recommendAction(input: RecommendInput): Promise<RecommendResponse> {
  try {
    await enforce('recommend', 15, 10 * 60)
    return { ok: true, data: await recommend(clampInput(input)) }
  } catch (e) {
    if (e instanceof RateLimitError) return { ok: false, error: e.message }
    console.error('[recommendAction]', e)
    const msg = e instanceof Error ? e.message : ''
    return { ok: false, error: msg.startsWith('Selecione') || msg.startsWith('Adicione') ? msg : GENERIC_ERROR }
  }
}
