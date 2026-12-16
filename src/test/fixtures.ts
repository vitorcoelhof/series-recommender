import type { Show } from '@/lib/justwatch'
import type { Recommendation } from '@/lib/recommender'
import type { WatchedShow } from '@/lib/types'

/** Dados fictícios de teste (não são dados de usuários reais). */
export function show(id: string, title: string, extra: Partial<Show> = {}): Show {
  return {
    id,
    title,
    originalTitle: title,
    year: 2020,
    poster: '',
    imdbScore: null,
    imdbVotes: null,
    genres: [],
    description: '',
    providers: [],
    ...extra,
  }
}

export function watched(id: string, title: string, extra: Partial<WatchedShow> = {}): WatchedShow {
  return { id, title, originalTitle: title, year: 2020, poster: '', ...extra }
}

export function recommendation(extra: Partial<Recommendation> = {}): Recommendation {
  return {
    ...show('ts-rec-1', 'Série Teste Alfa'),
    originalTitle: 'Test Series Alpha',
    year: 2021,
    imdbScore: 8.46,
    genres: ['Drama', 'Suspense', 'Crime', 'Mistério'],
    description: 'Descrição de teste.',
    reason: 'Porque você gostou de Série Teste Beta',
    matchedProviders: ['netflix', 'max'],
    ...extra,
  }
}

/** Resposta de fetch falsa. */
export function jsonResponse(body: unknown, ok = true, status = 200) {
  return Promise.resolve({ ok, status, json: () => Promise.resolve(body) } as Response)
}
