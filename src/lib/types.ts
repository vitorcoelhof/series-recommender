/** Série que o usuário já assistiu. */
export interface WatchedShow {
  /** id do JustWatch, ou `raw:<titulo>` quando não foi encontrada */
  id: string
  title: string
  originalTitle: string
  year: number | null
  poster: string
  /** Quantas temporadas já lançadas o usuário "conhece". Definido na 1ª checagem de temporadas. */
  seasonsSeen?: number
  /** Data (YYYY-MM-DD) de estreia anunciada que o usuário já dispensou */
  snoozedUntil?: string
}

export type BasisMode = 'all' | 'some'

/** Tudo que o app guarda do usuário (navegador ou nuvem). */
export interface Profile {
  providers: string[]
  watched: WatchedShow[]
  mode: BasisMode
  basisIds: string[]
  dismissed: string[]
  updatedAt?: number
}

export const EMPTY_PROFILE: Profile = {
  providers: [],
  watched: [],
  mode: 'all',
  basisIds: [],
  dismissed: [],
}

/** Normaliza/valida um perfil vindo de fora (storage, rede). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function sanitizeProfile(raw: any): Profile | null {
  if (!raw || typeof raw !== 'object') return null
  const strArr = (v: unknown, max: number) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, max) : []
  const watched: WatchedShow[] = Array.isArray(raw.watched)
    ? raw.watched
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .filter((w: any) => w && typeof w.id === 'string' && typeof w.title === 'string')
        .slice(0, 1000)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((w: any) => ({
          id: w.id.slice(0, 200),
          title: w.title.slice(0, 300),
          originalTitle: typeof w.originalTitle === 'string' ? w.originalTitle.slice(0, 300) : w.title.slice(0, 300),
          year: typeof w.year === 'number' ? w.year : null,
          poster: typeof w.poster === 'string' && w.poster.startsWith('https://images.justwatch.com/') ? w.poster : '',
          ...(typeof w.seasonsSeen === 'number' ? { seasonsSeen: w.seasonsSeen } : {}),
          ...(typeof w.snoozedUntil === 'string' ? { snoozedUntil: w.snoozedUntil.slice(0, 10) } : {}),
        }))
    : []
  return {
    providers: strArr(raw.providers, 50),
    watched,
    mode: raw.mode === 'some' ? 'some' : 'all',
    basisIds: strArr(raw.basisIds, 1000),
    dismissed: strArr(raw.dismissed, 300),
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : undefined,
  }
}
