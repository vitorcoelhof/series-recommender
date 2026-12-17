import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OngoingShows, ONGOING_PREVIEW } from '../OngoingShows'
import type { OngoingInfo } from '@/lib/ongoing'
import type { WatchedShow } from '@/lib/types'

const show = (id: string, title: string): WatchedShow => ({ id, title, originalTitle: title, year: 2020, poster: '' })
const info = (status: OngoingInfo['status'], over: Partial<OngoingInfo> = {}): OngoingInfo => ({
  status, nextDate: null, nextSeason: null, nextEpisode: null, lastSeason: null, ...over,
})
const noop = () => {}

describe('OngoingShows', () => {
  it('não renderiza com a lista vazia', () => {
    const { container } = render(<OngoingShows watched={[]} infos={{}} pending={0} error={null} onRetry={noop} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('mostra só as séries em andamento, com status e detalhe', () => {
    const watched = [show('ts1', 'Landman'), show('ts2', 'Breaking Bad'), show('ts3', 'Dexter'), show('ts4', 'Fargo')]
    render(
      <OngoingShows
        watched={watched}
        infos={{
          ts1: info('waiting', { lastSeason: 2 }),
          ts2: info('ended'),
          ts3: info('new-season', { nextSeason: 2, nextDate: '2099-01-10' }),
          ts4: info('uncertain'),
        }}
        pending={0}
        error={null}
        onRetry={noop}
      />
    )
    const section = screen.getByRole('region', { name: 'Ainda não terminaram' })
    const items = within(section).getAllByRole('listitem')
    expect(items.map((li) => within(li).getByText(/Landman|Dexter|Fargo|Breaking/).textContent)).toEqual(['Dexter', 'Landman', 'Fargo'])
    expect(within(items[0]).getByText('Nova temporada a caminho')).toBeInTheDocument()
    expect(within(items[0]).getByText(/Temporada 2 estreia 10 jan 2099/)).toBeInTheDocument()
    expect(within(items[1]).getByText('Aguardando nova temporada')).toBeInTheDocument()
    expect(within(items[1]).getByText('2 temporadas até agora · sem data de volta')).toBeInTheDocument()
    expect(within(items[2]).getByText('Renovação incerta')).toBeInTheDocument()
    expect(screen.queryByText('Breaking Bad')).not.toBeInTheDocument()
  })

  it('anuncia o carregamento', () => {
    render(<OngoingShows watched={[show('ts1', 'Landman')]} infos={{}} pending={1} error={null} onRetry={noop} />)
    expect(screen.getByRole('status')).toHaveTextContent('Verificando 1 série…')
    expect(screen.getByRole('region', { name: 'Ainda não terminaram' })).toHaveAttribute('aria-busy', 'true')
  })

  it('mostra o erro com botão de tentar de novo', async () => {
    const onRetry = jest.fn()
    render(<OngoingShows watched={[show('ts1', 'Landman')]} infos={{}} pending={0} error="Falhou" onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Falhou')
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('estado vazio quando todas terminaram', () => {
    render(<OngoingShows watched={[show('ts1', 'Friends')]} infos={{ ts1: info('ended') }} pending={0} error={null} onRetry={noop} />)
    expect(screen.getByText('Nenhuma série da sua lista está em andamento.')).toBeInTheDocument()
  })

  it('lista à parte as séries sem status confirmado', () => {
    render(<OngoingShows watched={[show('raw:senna', 'Senna')]} infos={{ 'raw:senna': info('unknown') }} pending={0} error={null} onRetry={noop} />)
    expect(screen.getByText('1 série sem status confirmado')).toBeInTheDocument()
    expect(screen.getByText(/podem estar em andamento: Senna/)).toBeInTheDocument()
  })

  it('"Ver todas" expande a lista e alterna aria-expanded', async () => {
    const watched = Array.from({ length: ONGOING_PREVIEW + 3 }, (_, i) => show(`ts${i}`, `Série ${i}`))
    const infos = Object.fromEntries(watched.map((w) => [w.id, info('waiting')]))
    render(<OngoingShows watched={watched} infos={infos} pending={0} error={null} onRetry={noop} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(ONGOING_PREVIEW)
    const btn = screen.getByRole('button', { name: `Ver todas (${ONGOING_PREVIEW + 3})` })
    expect(btn).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(btn)
    expect(screen.getAllByRole('listitem')).toHaveLength(ONGOING_PREVIEW + 3)
    expect(screen.getByRole('button', { name: 'Mostrar menos' })).toHaveAttribute('aria-expanded', 'true')
  })
})
