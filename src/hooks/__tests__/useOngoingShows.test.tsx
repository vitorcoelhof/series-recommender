import { act, renderHook, waitFor } from '@testing-library/react'
import { useOngoingShows } from '@/hooks/useOngoingShows'
import { checkOngoingAction } from '@/app/actions/ongoing'
import type { OngoingInfo } from '@/lib/ongoing'
import type { WatchedShow } from '@/lib/types'

jest.mock('../../app/actions/ongoing', () => ({ checkOngoingAction: jest.fn() }))
const action = checkOngoingAction as jest.MockedFunction<typeof checkOngoingAction>

const CACHE_KEY = 'sr:ongoing:v1'
const DAY = 24 * 60 * 60 * 1000

const info = (status: OngoingInfo['status']): OngoingInfo => ({
  status, nextDate: null, nextSeason: null, nextEpisode: null, lastSeason: 1,
})
const show = (id: string): WatchedShow => ({ id, title: `Série ${id}`, originalTitle: id, year: 2020, poster: '' })
const shows = (n: number, from = 1) => Array.from({ length: n }, (_, i) => show(`ts${from + i}`))

/** O servidor de mentira responde "waiting" para todos os ids pedidos. */
const answerAll = (status: OngoingInfo['status'] = 'waiting') =>
  action.mockImplementation(async (ids) => Object.fromEntries(ids.map((id) => [id, info(status)])))

const readCache = () => JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}')

beforeEach(() => {
  localStorage.clear()
  action.mockReset()
  jest.useRealTimers()
})

describe('useOngoingShows', () => {
  it('não consulta nada enquanto enabled=false', async () => {
    answerAll()
    renderHook(() => useOngoingShows(shows(3), false))
    await act(async () => {})
    expect(action).not.toHaveBeenCalled()
  })

  it('lista vazia não chama o servidor', async () => {
    answerAll()
    const { result } = renderHook(() => useOngoingShows([], true))
    await act(async () => {})
    expect(action).not.toHaveBeenCalled()
    expect(result.current.pending).toBe(0)
  })

  it('busca o que falta, preenche infos e grava no cache', async () => {
    answerAll('airing')
    const { result } = renderHook(() => useOngoingShows(shows(2), true))
    await waitFor(() => expect(result.current.pending).toBe(0))
    expect(action).toHaveBeenCalledWith(['ts1', 'ts2'])
    expect(result.current.infos.ts1.status).toBe('airing')
    expect(Object.keys(readCache())).toEqual(['ts1', 'ts2'])
  })

  it('divide 42 séries em lotes de 25 + 17', async () => {
    answerAll()
    const { result } = renderHook(() => useOngoingShows(shows(42), true))
    await waitFor(() => expect(result.current.pending).toBe(0))
    expect(action).toHaveBeenCalledTimes(2)
    expect(action.mock.calls[0][0]).toHaveLength(25)
    expect(action.mock.calls[1][0]).toHaveLength(17)
    expect(Object.keys(result.current.infos)).toHaveLength(42)
  })

  it('pending conta as séries em verificação', async () => {
    let release!: () => void
    action.mockImplementation((ids) => new Promise((r) => {
      release = () => r(Object.fromEntries(ids.map((id) => [id, info('waiting')])))
    }))
    const { result } = renderHook(() => useOngoingShows(shows(3), true))
    await waitFor(() => expect(result.current.pending).toBe(3))
    await act(async () => release())
    await waitFor(() => expect(result.current.pending).toBe(0))
  })

  it('usa o cache válido (< 3 dias) sem chamar o servidor', async () => {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ts1: { info: info('new-season'), at: Date.now() - 2 * DAY } }))
    answerAll()
    const { result } = renderHook(() => useOngoingShows([show('ts1')], true))
    await waitFor(() => expect(result.current.infos.ts1?.status).toBe('new-season'))
    expect(action).not.toHaveBeenCalled()
  })

  it('consulta de novo status confirmado com mais de 3 dias', async () => {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ts1: { info: info('new-season'), at: Date.now() - 3 * DAY - 1000 } }))
    answerAll('ended')
    const { result } = renderHook(() => useOngoingShows([show('ts1')], true))
    await waitFor(() => expect(result.current.infos.ts1?.status).toBe('ended'))
    expect(action).toHaveBeenCalledWith(['ts1'])
  })

  it('"sem informação" vale só 12h', async () => {
    const now = Date.now()
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      ts1: { info: info('unknown'), at: now - 11 * 60 * 60 * 1000 },
      ts2: { info: info('unknown'), at: now - 13 * 60 * 60 * 1000 },
    }))
    answerAll()
    const { result } = renderHook(() => useOngoingShows([show('ts1'), show('ts2')], true))
    await waitFor(() => expect(result.current.pending).toBe(0))
    await waitFor(() => expect(result.current.infos.ts2?.status).toBe('waiting'))
    expect(action).toHaveBeenCalledWith(['ts2'])
    expect(result.current.infos.ts1.status).toBe('unknown')
  })

  it('cache corrompido ou com formato errado não quebra', async () => {
    localStorage.setItem(CACHE_KEY, '{isso não é json')
    answerAll()
    const { result } = renderHook(() => useOngoingShows([show('ts1')], true))
    await waitFor(() => expect(result.current.infos.ts1?.status).toBe('waiting'))

    localStorage.setItem(CACHE_KEY, JSON.stringify({ ts9: { at: Date.now() } })) // sem info
    const r2 = renderHook(() => useOngoingShows([show('ts9')], true))
    await waitFor(() => expect(r2.result.current.infos.ts9?.status).toBe('waiting'))
  })

  it('séries não identificadas (raw:) viram unknown sem ir ao servidor', async () => {
    answerAll()
    const { result } = renderHook(() => useOngoingShows([show('raw:Série Obscura')], true))
    await waitFor(() => expect(result.current.infos['raw:Série Obscura']?.status).toBe('unknown'))
    expect(action).not.toHaveBeenCalled()
  })

  it('re-render com a mesma lista (novo array, mesmos ids) não refaz a consulta', async () => {
    answerAll()
    const { result, rerender } = renderHook(({ w }) => useOngoingShows(w, true), { initialProps: { w: shows(2) } })
    await waitFor(() => expect(result.current.pending).toBe(0))
    rerender({ w: shows(2).map((s) => ({ ...s, seasonsSeen: 3 })) })
    await act(async () => {})
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('série adicionada depois consulta só ela', async () => {
    answerAll()
    const { result, rerender } = renderHook(({ w }) => useOngoingShows(w, true), { initialProps: { w: shows(2) } })
    await waitFor(() => expect(result.current.pending).toBe(0))
    rerender({ w: [...shows(2), show('ts99')] })
    await waitFor(() => expect(result.current.infos.ts99).toBeDefined())
    expect(action).toHaveBeenLastCalledWith(['ts99'])
    expect(action).toHaveBeenCalledTimes(2)
  })

  it('erro do servidor mostra mensagem, zera pending e retry consulta de novo', async () => {
    answerAll()
    action.mockRejectedValueOnce(new Error('rate limit')) // só a 1ª chamada falha
    const { result } = renderHook(() => useOngoingShows(shows(2), true))
    await waitFor(() => expect(result.current.error).toMatch(/Não consegui verificar/))
    expect(result.current.pending).toBe(0)
    expect(readCache()).toEqual({})

    act(() => result.current.retry())
    await waitFor(() => expect(result.current.infos.ts1?.status).toBe('waiting'))
    expect(result.current.error).toBeNull()
    expect(action).toHaveBeenCalledTimes(2)
  })

  it('erro em um lote não impede o lote seguinte', async () => {
    answerAll()
    action.mockRejectedValueOnce(new Error('falhou'))
    const { result } = renderHook(() => useOngoingShows(shows(30), true))
    await waitFor(() => expect(result.current.pending).toBe(0))
    expect(action).toHaveBeenCalledTimes(2)
    expect(result.current.error).not.toBeNull()
    expect(Object.keys(result.current.infos)).toHaveLength(5) // só o 2º lote
  })

  it('localStorage cheio não quebra (segue sem cache)', async () => {
    answerAll()
    const spy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceeded') })
    const { result } = renderHook(() => useOngoingShows(shows(2), true))
    await waitFor(() => expect(result.current.infos.ts2?.status).toBe('waiting'))
    expect(result.current.error).toBeNull()
    spy.mockRestore()
  })

  it('id que o servidor não devolve vira "sem informação" e vai ao cache com validade curta', async () => {
    action.mockResolvedValue({ ts1: info('waiting') }) // ts2 some da resposta
    const { result } = renderHook(() => useOngoingShows(shows(2), true))
    await waitFor(() => expect(result.current.pending).toBe(0))
    expect(result.current.infos.ts2?.status).toBe('unknown')
    const cache = JSON.parse(localStorage.getItem('sr:ongoing:v1') ?? '{}')
    expect(cache.ts2.info.status).toBe('unknown')
  })
})
