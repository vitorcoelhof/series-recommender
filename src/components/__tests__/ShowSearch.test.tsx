import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ShowSearch } from '../ShowSearch'
import { jsonResponse, show } from '@/test/fixtures'

const SEARCH_LABEL = /buscar série que você já viu/i

const results = [
  show('ts-1', 'Série Teste Um', { originalTitle: 'Test One', year: 2019 }),
  show('ts-2', 'Série Teste Dois', { year: 2021 }),
  show('ts-3', 'Série Teste Três', { year: 2022 }),
]

let fetchMock: jest.Mock

beforeEach(() => {
  fetchMock = jest.fn(() => jsonResponse(results))
  global.fetch = fetchMock as unknown as typeof fetch
})

afterEach(() => {
  jest.restoreAllMocks()
})

function setup(watchedIds: string[] = []) {
  const onAdd = jest.fn()
  const user = userEvent.setup()
  render(<ShowSearch watchedIds={new Set(watchedIds)} onAdd={onAdd} />)
  const input = screen.getByRole('combobox', { name: SEARCH_LABEL })
  return { onAdd, user, input }
}

function isDisabled(el: HTMLElement) {
  return (
    el.getAttribute('aria-disabled') === 'true' ||
    (el as HTMLButtonElement).disabled === true ||
    el.querySelector('button:disabled') !== null
  )
}

describe('ShowSearch', () => {
  it('tem um combobox rotulado para o leitor de tela', () => {
    const { input } = setup()
    expect(input).toHaveAccessibleName(SEARCH_LABEL)
  })

  it('não busca com menos de 2 letras', async () => {
    const { user, input } = setup()
    await user.type(input, 'a')
    await new Promise((r) => setTimeout(r, 400))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('com 2+ letras chama /api/search com a query codificada e mostra as sugestões', async () => {
    const { user, input } = setup()
    await user.type(input, 'té st')
    expect(await screen.findAllByRole('option')).toHaveLength(3)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe(`/api/search?q=${encodeURIComponent('té st')}`)
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getByText('Série Teste Um')).toBeInTheDocument()
    expect(screen.getByText('2019 · Test One')).toBeInTheDocument()
  })

  it('faz debounce: digitação rápida gera uma só busca', async () => {
    const { user, input } = setup()
    await user.type(input, 'série')
    await screen.findAllByRole('option')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('setas e Enter adicionam a sugestão ativa e limpam o campo', async () => {
    const { user, input, onAdd } = setup()
    await user.type(input, 'série')
    const options = await screen.findAllByRole('option')
    expect(options[0]).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}') // para no último
    expect(screen.getAllByRole('option')[2]).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{ArrowUp}')
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{Enter}')

    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(onAdd).toHaveBeenCalledWith({
      id: 'ts-2', title: 'Série Teste Dois', originalTitle: 'Série Teste Dois', year: 2021, poster: '',
    })
    expect(input).toHaveValue('')
  })

  it('aria-activedescendant aponta para a opção ativa', async () => {
    const { user, input } = setup()
    await user.type(input, 'série')
    const options = await screen.findAllByRole('option')
    await user.keyboard('{ArrowDown}')
    expect(input).toHaveAttribute('aria-activedescendant', options[1].id)
    expect(input).toHaveAttribute('aria-expanded', 'true')
  })

  it('clique numa sugestão adiciona', async () => {
    const { user, input, onAdd } = setup()
    await user.type(input, 'série')
    await user.click(await screen.findByText('Série Teste Três'))
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ id: 'ts-3' }))
  })

  it('Escape fecha a lista', async () => {
    const { user, input } = setup()
    await user.type(input, 'série')
    await screen.findAllByRole('option')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
    expect(input).toHaveAttribute('aria-expanded', 'false')
  })

  it('mostra "Nada encontrado" quando a busca volta vazia', async () => {
    fetchMock.mockImplementation(() => jsonResponse([]))
    const { user, input } = setup()
    await user.type(input, 'xyzw')
    expect(await screen.findByText(/nada encontrado/i)).toBeInTheDocument()
    expect(screen.queryAllByRole('option')).toHaveLength(0)
  })

  it('série já na lista aparece desabilitada e não é adicionada (clique nem Enter)', async () => {
    const { user, input, onAdd } = setup(['ts-1'])
    await user.type(input, 'série')
    const options = await screen.findAllByRole('option')
    expect(isDisabled(options[0])).toBe(true)
    expect(isDisabled(options[1])).toBe(false)
    expect(screen.getByText(/na lista/i)).toBeInTheDocument()

    await user.click(screen.getByText('Série Teste Um'))
    input.focus()
    await user.keyboard('{Enter}')
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('falha de rede não quebra: mostra "Nada encontrado"', async () => {
    fetchMock.mockImplementation(() => Promise.reject(new TypeError('network down')))
    const { user, input } = setup()
    await user.type(input, 'série')
    expect(await screen.findByText(/nada encontrado/i)).toBeInTheDocument()
    expect(input).toBeEnabled()
  })

  it('resposta HTTP de erro (500) não quebra nem vira sugestão', async () => {
    fetchMock.mockImplementation(() => jsonResponse({ error: 'upstream' }, false, 500))
    const { user, input } = setup()
    await user.type(input, 'série')
    await waitFor(() => expect(screen.queryByText(/buscando/i)).not.toBeInTheDocument())
    expect(screen.queryAllByRole('option')).toHaveLength(0)
    expect(input).toBeEnabled()
  })

  it('clique fora fecha a lista', async () => {
    const { user, input } = setup()
    await user.type(input, 'série')
    await screen.findAllByRole('option')
    await user.click(document.body)
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })
})
