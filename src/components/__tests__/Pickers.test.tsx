import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProviderPicker } from '../ProviderPicker'
import { BasisPicker, type BasisMode } from '../BasisPicker'
import { PROVIDERS } from '@/lib/providers'
import { watched } from '@/test/fixtures'

function ProviderHarness({ initial = [] as string[], spy }: { initial?: string[]; spy: jest.Mock }) {
  const [sel, setSel] = useState(initial)
  return (
    <ProviderPicker
      selected={sel}
      onToggle={(id) => { spy(id); setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])) }}
    />
  )
}

describe('ProviderPicker', () => {
  it('mostra um botão por streaming, com aria-pressed refletindo a seleção', () => {
    render(<ProviderPicker selected={['netflix']} onToggle={jest.fn()} />)
    expect(screen.getAllByRole('button')).toHaveLength(PROVIDERS.length)
    expect(screen.getByRole('button', { name: /netflix/i })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /prime video/i })).toHaveAttribute('aria-pressed', 'false')
  })

  it('clicar alterna aria-pressed e chama onToggle com o id', async () => {
    const spy = jest.fn()
    const user = userEvent.setup()
    render(<ProviderHarness spy={spy} />)
    const btn = screen.getByRole('button', { name: /hbo max/i })
    await user.click(btn)
    expect(spy).toHaveBeenLastCalledWith('max')
    expect(btn).toHaveAttribute('aria-pressed', 'true')
    await user.click(btn)
    expect(btn).toHaveAttribute('aria-pressed', 'false')
  })

  it('funciona por teclado (Tab + Espaço)', async () => {
    const spy = jest.fn()
    const user = userEvent.setup()
    render(<ProviderHarness spy={spy} />)
    await user.tab()
    await user.keyboard(' ')
    expect(spy).toHaveBeenCalledWith(PROVIDERS[0].id)
  })
})

const list = [watched('ts-a', 'Série Teste A'), watched('ts-b', 'Série Teste B')]

function BasisHarness({ onToggleSpy }: { onToggleSpy: jest.Mock }) {
  const [mode, setMode] = useState<BasisMode>('all')
  const [sel, setSel] = useState<string[]>([])
  return (
    <BasisPicker
      mode={mode}
      onModeChange={setMode}
      watched={list}
      selected={sel}
      onToggle={(id) => { onToggleSpy(id); setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])) }}
    />
  )
}

describe('BasisPicker', () => {
  it('modo "all" pressionado e sem chips de séries', () => {
    render(<BasisHarness onToggleSpy={jest.fn()} />)
    expect(screen.getByRole('button', { name: /todas que já vi/i })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /só algumas/i })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText(/usa as 2 séries/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /série teste a/i })).not.toBeInTheDocument()
  })

  it('trocar para "Só algumas" alterna aria-pressed e mostra os chips', async () => {
    const user = userEvent.setup()
    render(<BasisHarness onToggleSpy={jest.fn()} />)
    await user.click(screen.getByRole('button', { name: /só algumas/i }))
    expect(screen.getByRole('button', { name: /só algumas/i })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /todas que já vi/i })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText(/toque nas séries/i)).toBeInTheDocument()
  })

  it('chip de série alterna aria-pressed e atualiza o contador', async () => {
    const spy = jest.fn()
    const user = userEvent.setup()
    render(<BasisHarness onToggleSpy={spy} />)
    await user.click(screen.getByRole('button', { name: /só algumas/i }))
    const chip = screen.getByRole('button', { name: /série teste b/i })
    expect(chip).toHaveAttribute('aria-pressed', 'false')
    await user.click(chip)
    expect(spy).toHaveBeenCalledWith('ts-b')
    expect(chip).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('1 selecionada')).toBeInTheDocument()
    await user.click(chip)
    expect(chip).toHaveAttribute('aria-pressed', 'false')
  })
})
