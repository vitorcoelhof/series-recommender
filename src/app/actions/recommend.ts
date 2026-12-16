'use server'

import { recommend, type RecommendInput, type RecommendResult } from '@/lib/recommender'

export type RecommendResponse = { ok: true; data: RecommendResult } | { ok: false; error: string }

export async function recommendAction(input: RecommendInput): Promise<RecommendResponse> {
  try {
    return { ok: true, data: await recommend(input) }
  } catch (e) {
    console.error('[recommendAction]', e)
    const msg = e instanceof Error ? e.message : ''
    return { ok: false, error: msg.startsWith('Selecione') || msg.startsWith('Adicione') ? msg : 'Não consegui gerar recomendações agora. Tenta de novo em instantes.' }
  }
}
