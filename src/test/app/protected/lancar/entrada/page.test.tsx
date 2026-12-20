import { fireEvent, screen } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LancarEntradaPage } from '@/app/protected/lancar/entrada/page'
import { AvisoDesfazerProvider } from '@/shared/components/contas/aviso-desfazer'
import type { AcoesContas } from '@/shared/contexts/contas/context'
import type { DadosContas } from '@/shared/domain/contas/types'
import { renderComContas } from '@/test/helpers/render-com-contas'
import { umaCategoria, umaEmpresa, umaEntrada } from '@/test/shared/domain/contas/dados-de-teste'

vi.mock('@/shared/hooks/use-cena', () => ({ useCena: vi.fn() }))

const HOJE = new Date(2026, 11, 11, 10, 0, 0)

function Local() {
  const { pathname, search } = useLocation()
  return <div data-testid="local">{pathname + search}</div>
}

const salario = umaCategoria({ id: 'cat-salario', nome: 'Salário', tipo: 'entrada' })
const freela = umaCategoria({ id: 'cat-freela', nome: 'Freela', tipo: 'entrada' })
const mercado = umaCategoria({ id: 'cat-mercado', nome: 'Mercado', tipo: 'gasto' })
const categorias = [salario, freela, mercado]

function renderEntrada(
  rota = '/lancar/entrada',
  dados: Partial<DadosContas> = {},
  acoes: Partial<AcoesContas> = {},
) {
  return renderComContas(
    <AvisoDesfazerProvider>
      <Routes>
        <Route path="/lancar/entrada" element={<LancarEntradaPage />} />
        <Route path="*" element={<Local />} />
      </Routes>
    </AvisoDesfazerProvider>,
    { dados: { categorias, ...dados }, acoes, rota, email: 'lucas@x.com' },
  )
}

function preencher(valor: string, descricao: string) {
  fireEvent.change(screen.getByLabelText('Valor'), { target: { value: valor } })
  fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: descricao } })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(HOJE)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('LancarEntradaPage', () => {
  it('nova entrada: só categorias de entrada, hoje como data e salva', async () => {
    const salvarEntrada = vi.fn().mockResolvedValue(undefined)
    renderEntrada('/lancar/entrada', {}, { salvarEntrada })

    expect(screen.getByRole('heading', { name: 'Nova entrada' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mercado' })).not.toBeInTheDocument()
    expect(screen.getByLabelText(/^Data · Hoje, 11\/12/)).toHaveValue('2026-12-11')
    expect(screen.getByRole('button', { name: 'Salvar entrada' })).toBeDisabled()

    preencher('6.600', 'Salário')
    fireEvent.click(screen.getByRole('button', { name: 'Freela' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar entrada' }))

    await vi.waitFor(() =>
      expect(salvarEntrada).toHaveBeenCalledWith({
        descricao: 'Salário',
        valor: 660000,
        data: '2026-12-11',
        dono: 'lucas@x.com',
        categoriaId: 'cat-freela',
      }),
    )
    expect(await screen.findByTestId('local')).toHaveTextContent('/contas?aba=entradas&mes=2026-12')
  })

  it('nova entrada com nota exige empresa', async () => {
    const salvarEntrada = vi.fn().mockResolvedValue(undefined)
    renderEntrada(
      '/lancar/entrada',
      {
        empresas: [
          umaEmpresa({ id: 'emp-1', nome: 'Lucas Viscaino MEI' }),
          umaEmpresa({ id: 'emp-2', nome: 'Outra ME' }),
        ],
      },
      { salvarEntrada },
    )

    preencher('3900', 'Freela Agência X')
    const salvar = screen.getByRole('button', { name: 'Salvar entrada' })
    expect(salvar).toBeEnabled()

    const interruptor = screen.getByRole('switch', { name: /Com nota fiscal/ })
    fireEvent.click(interruptor)
    expect(interruptor).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText('entra no faturamento da empresa')).toBeInTheDocument()
    expect(salvar).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Lucas Viscaino MEI' }))
    expect(salvar).toBeEnabled()
    fireEvent.change(screen.getByLabelText('Número da nota (opcional)'), {
      target: { value: '000.142' },
    })
    fireEvent.click(salvar)

    await vi.waitFor(() =>
      expect(salvarEntrada).toHaveBeenCalledWith(
        expect.objectContaining({ empresaId: 'emp-1', numeroNota: '000.142', valor: 390000 }),
      ),
    )
  })

  it('com uma empresa só, ela já vem escolhida e o número da nota é opcional', async () => {
    const salvarEntrada = vi.fn().mockResolvedValue(undefined)
    renderEntrada('/lancar/entrada', { empresas: [umaEmpresa()] }, { salvarEntrada })

    preencher('100', 'Nota avulsa')
    fireEvent.click(screen.getByRole('switch', { name: /Com nota fiscal/ }))
    expect(screen.getByRole('button', { name: 'Lucas Dev' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Salvar entrada' }))

    await vi.waitFor(() => expect(salvarEntrada).toHaveBeenCalled())
    const [salva] = salvarEntrada.mock.calls[0]
    expect(salva.empresaId).toBe('emp-1')
    expect('numeroNota' in salva).toBe(false)
  })

  it('sem empresa cadastrada, avisa para cadastrar em Ajustes', () => {
    renderEntrada()
    fireEvent.click(screen.getByRole('switch', { name: /Com nota fiscal/ }))
    expect(
      screen.getByText('Cadastre a empresa em Ajustes para lançar com nota.'),
    ).toBeInTheDocument()
  })

  it('recusa ao salvar aparece sob o botão e dá para tentar de novo', async () => {
    const salvarEntrada = vi.fn().mockRejectedValue(new Error('Não deu para gravar.'))
    renderEntrada('/lancar/entrada', {}, { salvarEntrada })

    preencher('50', 'Reembolso')
    fireEvent.click(screen.getByRole('button', { name: 'Salvar entrada' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para gravar.')
    expect(screen.getByRole('button', { name: 'Salvar entrada' })).toBeEnabled()
    expect(screen.getByLabelText('Descrição')).toHaveValue('Reembolso')
  })

  it('Repetir abre nova entrada com os mesmos dados e a data de hoje', async () => {
    const salvarEntrada = vi.fn().mockResolvedValue(undefined)
    const anterior = umaEntrada({
      id: 'e-nov',
      descricao: 'Freela Agência X',
      valor: 390000,
      data: '2026-11-06',
      categoriaId: 'cat-freela',
      empresaId: 'emp-1',
      numeroNota: '000.141',
    })
    renderEntrada(
      '/lancar/entrada?editar=e-nov',
      { entradas: [anterior], empresas: [umaEmpresa()] },
      { salvarEntrada },
    )

    expect(screen.getByRole('heading', { name: 'Editar entrada' })).toBeInTheDocument()
    expect(screen.getByLabelText(/^Data/)).toHaveValue('2026-11-06')
    fireEvent.click(screen.getByRole('button', { name: 'Repetir' }))

    expect(screen.getByRole('heading', { name: 'Nova entrada' })).toBeInTheDocument()
    expect(screen.getByLabelText('Valor')).toHaveValue('3.900,00')
    expect(screen.getByLabelText('Descrição')).toHaveValue('Freela Agência X')
    expect(screen.getByLabelText(/^Data/)).toHaveValue('2026-12-11')
    expect(screen.getByRole('switch', { name: /Com nota fiscal/ })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.getByLabelText('Número da nota (opcional)')).toHaveValue('')

    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '4.100' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar entrada' }))
    await vi.waitFor(() =>
      expect(salvarEntrada).toHaveBeenCalledWith({
        descricao: 'Freela Agência X',
        valor: 410000,
        data: '2026-12-11',
        dono: 'lucas@x.com',
        categoriaId: 'cat-freela',
        empresaId: 'emp-1',
      }),
    )
  })

  it('editar mantém a entrada e apagar confirma e mostra Desfazer', async () => {
    const salvarEntrada = vi.fn().mockResolvedValue(undefined)
    const entrada = umaEntrada({ id: 'e1', descricao: 'Bônus', categoriaId: 'cat-salario' })
    renderEntrada('/lancar/entrada?editar=e1', { entradas: [entrada] }, { salvarEntrada })

    fireEvent.click(screen.getByRole('button', { name: 'Apagar entrada' }))
    expect(screen.getByText('Apagar Bônus?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))

    await vi.waitFor(() =>
      expect(salvarEntrada).toHaveBeenCalledWith({ ...entrada, apagadoEm: '2026-12-11' }),
    )
    expect(await screen.findByText(/Entrada apagada/)).toBeInTheDocument()
    expect(screen.getByTestId('local')).toHaveTextContent('/contas?aba=entradas&mes=2026-12')
  })

  it('entrada que não existe mais mostra o aviso', () => {
    renderEntrada('/lancar/entrada?editar=sumiu')
    expect(screen.getByText('Essa entrada não existe mais.')).toBeInTheDocument()
  })
})
