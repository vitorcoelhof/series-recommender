import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ResultCard } from '../ResultCard'
import { recommendation } from '@/test/fixtures'

function setup(item = recommendation()) {
  const onWatched = jest.fn()
  const onDismiss = jest.fn()
  render(<ResultCard item={item} onWatched={onWatched} onDismiss={onDismiss} />)
  return { onWatched, onDismiss, user: userEvent.setup() }
}

describe('ResultCard', () => {
  it('renderiza título, original, nota, ano, gêneros, motivo e streamings', () => {
    setup()
    expect(screen.getByRole('heading', { name: 'Série Teste Alfa' })).toBeInTheDocument()
    expect(screen.getByText('Test Series Alpha')).toBeInTheDocument()
    expect(screen.getByText(/8\.5/)).toBeInTheDocument()
    expect(screen.getByText('2021')).toBeInTheDocument()
    expect(screen.getByText('Drama · Suspense · Crime')).toBeInTheDocument() // só 3 gêneros
    expect(screen.getByText(/Porque você gostou de Série Teste Beta/)).toBeInTheDocument()
    expect(screen.getByText('Netflix')).toBeInTheDocument()
    expect(screen.getByText('HBO Max')).toBeInTheDocument()
  })

  it('não repete o título original quando é igual ao título', () => {
    setup(recommendation({ originalTitle: 'Série Teste Alfa' }))
    expect(screen.getAllByText('Série Teste Alfa')).toHaveLength(1)
  })

  it('sem nota não mostra estrela; streaming desconhecido é ignorado', () => {
    setup(recommendation({ imdbScore: null, matchedProviders: ['netflix', 'inexistente'] }))
    expect(screen.queryByText(/★/)).not.toBeInTheDocument()
    expect(screen.getByText('Netflix')).toBeInTheDocument()
    expect(screen.queryByText('inexistente')).not.toBeInTheDocument()
  })

  it('"Já assisti" chama onWatched', async () => {
    const { user, onWatched, onDismiss } = setup()
    await user.click(screen.getByRole('button', { name: /já assisti/i }))
    expect(onWatched).toHaveBeenCalledTimes(1)
    expect(onDismiss).not.toHaveBeenCalled()
  })

  it('"Não curti" chama onDismiss', async () => {
    const { user, onWatched, onDismiss } = setup()
    await user.click(screen.getByRole('button', { name: /não curti/i }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(onWatched).not.toHaveBeenCalled()
  })
})
