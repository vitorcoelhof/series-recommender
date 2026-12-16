import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WatchedShows } from '../WatchedShows'
import { importListAction } from '@/app/actions/importList'
import { watched } from '@/test/fixtures'
import type { WatchedShow } from '@/lib/types'

// caminho relativo: o alias @/ é reescrito pelo SWC nos imports, mas não dentro de jest.mock
jest.mock('../../app/actions/importList', () => ({ importListAction: jest.fn() }))
const importMock = importListAction as jest.MockedFunction<typeof importListAction>

function setup(list: WatchedShow[] = []) {
  const props = { watched: list, onAdd: jest.fn(), onRemove: jest.fn(), onClear: jest.fn() }
  const user = userEvent.setup()
  render(<WatchedShows {...props} />)
  return { ...props, user }
}

const many = (n: number) => Array.from({ length: n }, (_, i) => watched(`ts-${i}`, `Série Teste ${i}`))

beforeEach(() => {
  importMock.mockReset()
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve([]) } as Response)) as unknown as typeof fetch
})

// O diálogo pode ser <dialog> nativo (role dialog) ou role="alertdialog" (spec do Design).
async function findConfirmDialog() {
  return waitFor(() => {
    const d = screen.queryByRole('alertdialog') ?? screen.queryByRole('dialog')
    if (!d) throw new Error('diálogo de confirmação não encontrado')
    return d
  })
}

// jsdom não implementa showModal/close do <dialog>: polyfill mínimo para o ConfirmDialog nativo.
beforeAll(() => {
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & Record<string, unknown>
  if (!proto.showModal) proto.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', '') }
  if (!proto.close) proto.close = function (this: HTMLDialogElement) { this.removeAttribute('open'); this.dispatchEvent(new Event('close')) }
})

describe('WatchedShows', () => {
  it('lista vazia mostra a mensagem e não mostra "Limpar lista"', () => {
    setup()
    expect(screen.getByText(/nenhuma série ainda/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /limpar lista/i })).not.toBeInTheDocument()
  })

  it('renderiza a busca (combobox) junto', () => {
    setup()
    expect(screen.getByRole('combobox', { name: /buscar série que você já viu/i })).toBeInTheDocument()
  })

  it('mostra as séries e o botão remover chama onRemove com o id', async () => {
    const { user, onRemove } = setup([watched('ts-a', 'Série Teste A'), watched('ts-b', 'Série Teste B')])
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Remover Série Teste B' }))
    expect(onRemove).toHaveBeenCalledWith('ts-b')
  })

  it('importar: botão fica desabilitado com textarea vazia', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: /colar uma lista/i }))
    expect(screen.getByLabelText(/lista de séries, uma por linha/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /importar lista/i })).toBeDisabled()
  })

  it('importar: adiciona só as novas e informa as não encontradas', async () => {
    importMock.mockResolvedValue({
      found: [watched('ts-a', 'Série Teste A'), watched('ts-new', 'Série Teste Nova')],
      notFound: ['Série Inexistente'],
    })
    const { user, onAdd } = setup([watched('ts-a', 'Série Teste A')])
    await user.click(screen.getByRole('button', { name: /colar uma lista/i }))
    const textarea = screen.getByLabelText(/lista de séries, uma por linha/i)
    await user.type(textarea, 'Série Teste A{enter}Série Teste Nova{enter}Série Inexistente')
    await user.click(screen.getByRole('button', { name: /importar lista/i }))

    expect(importMock).toHaveBeenCalledWith('Série Teste A\nSérie Teste Nova\nSérie Inexistente')
    expect(onAdd).toHaveBeenCalledWith([expect.objectContaining({ id: 'ts-new' })])
    expect(await screen.findByText(/1 adicionada · não encontrei: Série Inexistente/)).toBeInTheDocument()
    // com não encontradas, a importação continua aberta e o campo é limpo
    expect(screen.getByLabelText(/lista de séries, uma por linha/i)).toHaveValue('')
  })

  it('importar tudo encontrado fecha a área de importação', async () => {
    importMock.mockResolvedValue({ found: [watched('ts-x', 'X'), watched('ts-y', 'Y')], notFound: [] })
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: /colar uma lista/i }))
    await user.type(screen.getByLabelText(/lista de séries, uma por linha/i), 'X{enter}Y')
    await user.click(screen.getByRole('button', { name: /importar lista/i }))
    expect(await screen.findByText('2 adicionadas')).toBeInTheDocument()
    expect(screen.queryByLabelText(/lista de séries, uma por linha/i)).not.toBeInTheDocument()
  })

  it('erro no import mostra mensagem de falha e reabilita', async () => {
    importMock.mockRejectedValue(new Error('boom'))
    const { user, onAdd } = setup()
    await user.click(screen.getByRole('button', { name: /colar uma lista/i }))
    await user.type(screen.getByLabelText(/lista de séries, uma por linha/i), 'Qualquer')
    await user.click(screen.getByRole('button', { name: /importar lista/i }))
    expect(await screen.findByText(/falhou ao importar/i)).toBeInTheDocument()
    expect(onAdd).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /importar lista/i })).toBeEnabled()
  })

  it('filtro não aparece com 12 séries', () => {
    setup(many(12))
    expect(screen.queryByLabelText(/filtrar séries/i)).not.toBeInTheDocument()
  })

  it('filtro aparece com mais de 12 séries e filtra por título', async () => {
    const list = [...many(12), watched('ts-z', 'Zeta Teste', { originalTitle: 'Omega Original' })]
    const { user } = setup(list)
    const filter = screen.getByLabelText(/filtrar séries/i)
    await user.type(filter, 'zeta')
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(1)
    expect(within(items[0]).getByText('Zeta Teste')).toBeInTheDocument()
  })

  it('filtro também acha pelo título original', async () => {
    const list = [...many(12), watched('ts-z', 'Zeta Teste', { originalTitle: 'Omega Original' })]
    const { user } = setup(list)
    await user.type(screen.getByLabelText(/filtrar séries/i), 'omega')
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })

  it('"Limpar lista" abre diálogo; Cancelar não limpa', async () => {
    const { user, onClear } = setup([watched('ts-a', 'Série Teste A')])
    await user.click(screen.getByRole('button', { name: /limpar lista/i }))
    const dialog = await findConfirmDialog()
    await user.click(within(dialog).getByRole('button', { name: /cancelar/i }))
    expect(onClear).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('"Limpar lista" abre diálogo; confirmar chama onClear', async () => {
    const { user, onClear } = setup([watched('ts-a', 'Série Teste A')])
    await user.click(screen.getByRole('button', { name: /limpar lista/i }))
    const dialog = await findConfirmDialog()
    expect(within(dialog).getByText(/remover todas as séries/i)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: /^(limpar|remover|confirmar)/i }))
    expect(onClear).toHaveBeenCalledTimes(1)
  })
})
