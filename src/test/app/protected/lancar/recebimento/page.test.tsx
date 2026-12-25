import { fireEvent, screen } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LancarRecebimentoPage } from '@/app/protected/lancar/recebimento/page'
import type { AcoesContas } from '@/shared/contexts/contas/context'
import type { DadosContas } from '@/shared/domain/contas/types'
import { renderComContas } from '@/test/helpers/render-com-contas'
import { umaCategoria, umaEmpresa, umRecebimento } from '@/test/shared/domain/contas/dados-de-teste'

vi.mock('@/shared/hooks/use-cena', () => ({ useCena: vi.fn() }))

const HOJE = new Date(2026, 11, 11, 10, 0, 0)

function Local() {
  const { pathname, search } = useLocation()
  return <div data-testid="local">{pathname + search}</div>
}

const salario = umaCategoria({ id: 'cat-salario', nome: 'Salário', tipo: 'entrada' })
const freela = umaCategoria({ id: 'cat-freela', nome: 'Freela', tipo: 'entrada' })
const cliente = umRecebimento({ desdeMes: '2026-10' })

function renderRecebimento(
  rota = '/lancar/recebimento',
  dados: Partial<DadosContas> = {},
  acoes: Partial<AcoesContas> = {},
) {
  return renderComContas(
    <Routes>
      <Route path="/lancar/recebimento" element={<LancarRecebimentoPage />} />
      <Route path="*" element={<Local />} />
    </Routes>,
    { dados: { categorias: [salario, freela], ...dados }, acoes, rota, email: 'lucas@x.com' },
  )
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(HOJE)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('LancarRecebimentoPage', () => {
  it('recebimento fixo: salvar, pausar e retomar', async () => {
    const salvarRecebimento = vi.fn().mockResolvedValue(undefined)
    const pausarRecebimento = vi.fn().mockResolvedValue(undefined)
    const retomarRecebimento = vi.fn().mockResolvedValue(undefined)
    const acoes = { salvarRecebimento, pausarRecebimento, retomarRecebimento }

    // Salvar um novo: começa no mês aberto na tela.
    const novo = renderRecebimento('/lancar/recebimento?mes=2027-02', {}, acoes)
    expect(screen.getByRole('heading', { name: 'Recebimento fixo' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '1500' } })
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Studio Lume' } })
    expect(screen.getByRole('button', { name: 'Salvar recebimento' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Todo dia'), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar recebimento' }))
    await vi.waitFor(() =>
      expect(salvarRecebimento).toHaveBeenCalledWith(
        {
          desdeMes: '2027-02',
          descricao: 'Studio Lume',
          valor: 150000,
          dia: 5,
          dono: 'lucas@x.com',
          categoriaId: 'cat-salario',
        },
        undefined,
        undefined,
      ),
    )
    novo.unmount()

    // Pausar a partir do mês aberto.
    const pausar = renderRecebimento(
      '/lancar/recebimento?editar=rec-1&mes=2027-01',
      { recebimentos: [cliente] },
      acoes,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }))
    await vi.waitFor(() => expect(pausarRecebimento).toHaveBeenCalledWith('rec-1', '2027-01'))
    expect(await screen.findByTestId('local')).toHaveTextContent('/contas?aba=entradas&mes=2027-01')
    pausar.unmount()

    // Retomar.
    const pausado = { ...cliente, pausas: [{ desde: '2026-11' }] }
    renderRecebimento(
      '/lancar/recebimento?editar=rec-1&mes=2026-12',
      { recebimentos: [pausado] },
      acoes,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Retomar' }))
    await vi.waitFor(() => expect(retomarRecebimento).toHaveBeenCalledWith('rec-1', '2026-12'))
  })

  it('novo sem mês na busca começa no mês de hoje', async () => {
    const salvarRecebimento = vi.fn().mockResolvedValue(undefined)
    renderRecebimento('/lancar/recebimento', {}, { salvarRecebimento })
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '10' } })
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'X' } })
    fireEvent.change(screen.getByLabelText('Todo dia'), { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar recebimento' }))
    await vi.waitFor(() =>
      expect(salvarRecebimento).toHaveBeenCalledWith(
        expect.objectContaining({ desdeMes: '2026-12' }),
        undefined,
        undefined,
      ),
    )
  })

  it('editar pergunta o escopo depois do Salvar, mostrando o que mudou', async () => {
    const salvarRecebimento = vi.fn().mockResolvedValue(undefined)
    renderRecebimento(
      '/lancar/recebimento?editar=rec-1&mes=2026-12',
      { recebimentos: [cliente] },
      { salvarRecebimento },
    )

    expect(screen.getByRole('heading', { name: 'Editar recebimento' })).toBeInTheDocument()
    expect(screen.getByLabelText('Todo dia')).toHaveValue(5)
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '1.600' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar recebimento' }))

    expect(salvarRecebimento).not.toHaveBeenCalled()
    expect(screen.getByText('Valor: R$ 1.500,00 → R$ 1.600,00')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Este e os próximos' }))

    await vi.waitFor(() =>
      expect(salvarRecebimento).toHaveBeenCalledWith(
        { ...cliente, valor: 160000 },
        'proximos',
        '2026-12',
      ),
    )
  })

  it('editar parte do valor do mês: com ajuste de R$ 1 em jan, mostra 1,00 e volta a 70 só em jan', async () => {
    const salvarRecebimento = vi.fn().mockResolvedValue(undefined)
    const comAjuste = { ...cliente, valor: 7000, valoresPorMes: [{ mes: '2027-01', valor: 100 }] }
    renderRecebimento(
      '/lancar/recebimento?editar=rec-1&mes=2027-01',
      { recebimentos: [comAjuste] },
      { salvarRecebimento },
    )

    expect(screen.getByLabelText('Valor')).toHaveValue('1,00')
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '70,00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar recebimento' }))
    expect(screen.getByText('Valor: R$ 1,00 → R$ 70,00')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Só este mês' }))

    await vi.waitFor(() =>
      expect(salvarRecebimento).toHaveBeenCalledWith(
        { ...comAjuste, valor: 7000 },
        'este',
        '2027-01',
      ),
    )
  })

  it('mês que não vem: abre com o valor da regra, avisa e "Só este mês" traz o mês de volta', async () => {
    const salvarRecebimento = vi.fn().mockResolvedValue(undefined)
    const naoVem = { ...cliente, valor: 7000, valoresPorMes: [{ mes: '2027-01', valor: 0 }] }
    renderRecebimento(
      '/lancar/recebimento?editar=rec-1&mes=2027-01',
      { recebimentos: [naoVem] },
      { salvarRecebimento },
    )

    expect(screen.getByLabelText('Valor')).toHaveValue('70,00')
    expect(screen.getByText('Este mês está marcado como não vem.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar recebimento' }))
    expect(screen.getByText('Valor: R$ 0,00 → R$ 70,00')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Só este mês' }))

    await vi.waitFor(() =>
      expect(salvarRecebimento).toHaveBeenCalledWith({ ...naoVem, valor: 7000 }, 'este', '2027-01'),
    )
  })

  it('mês que vem normal não mostra o aviso de não vem', () => {
    renderRecebimento('/lancar/recebimento?editar=rec-1&mes=2027-01', { recebimentos: [cliente] })
    expect(screen.queryByText('Este mês está marcado como não vem.')).not.toBeInTheDocument()
  })

  it('mudar só o nome num mês com ajuste mantém o valor da regra em "Todos os meses"', async () => {
    const salvarRecebimento = vi.fn().mockResolvedValue(undefined)
    const comAjuste = { ...cliente, valor: 7000, valoresPorMes: [{ mes: '2027-01', valor: 100 }] }
    renderRecebimento(
      '/lancar/recebimento?editar=rec-1&mes=2027-01',
      { recebimentos: [comAjuste] },
      { salvarRecebimento },
    )
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Studio' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar recebimento' }))
    expect(screen.queryByText(/^Valor:/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Todos os meses' }))
    await vi.waitFor(() =>
      expect(salvarRecebimento).toHaveBeenCalledWith(
        { ...comAjuste, descricao: 'Studio' },
        'todos',
        '2027-01',
      ),
    )
  })

  it('editar sem mudar nada volta sem perguntar nem gravar', async () => {
    const salvarRecebimento = vi.fn().mockResolvedValue(undefined)
    renderRecebimento(
      '/lancar/recebimento?editar=rec-1&mes=2026-12',
      { recebimentos: [cliente] },
      { salvarRecebimento },
    )
    fireEvent.click(screen.getByRole('button', { name: 'Salvar recebimento' }))
    expect(await screen.findByTestId('local')).toHaveTextContent('/contas?aba=entradas&mes=2026-12')
    expect(salvarRecebimento).not.toHaveBeenCalled()
  })

  it('empresa opcional: com nota fiscal, exige a empresa', () => {
    renderRecebimento('/lancar/recebimento', {
      empresas: [umaEmpresa(), umaEmpresa({ id: 'emp-2', nome: 'Outra ME' })],
    })
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '1500' } })
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Studio Lume' } })
    fireEvent.change(screen.getByLabelText('Todo dia'), { target: { value: '5' } })
    const salvar = screen.getByRole('button', { name: 'Salvar recebimento' })
    expect(salvar).toBeEnabled()

    fireEvent.click(screen.getByRole('switch', { name: /Com nota fiscal/ }))
    expect(salvar).toBeDisabled()
    expect(screen.queryByLabelText('Número da nota (opcional)')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Outra ME' }))
    expect(salvar).toBeEnabled()
  })

  it('apagar pergunta o escopo e mostra Desfazer', async () => {
    const salvarRecebimento = vi.fn().mockResolvedValue(undefined)
    renderRecebimento(
      '/lancar/recebimento?editar=rec-1&mes=2026-12',
      { recebimentos: [cliente] },
      { salvarRecebimento },
    )

    fireEvent.click(screen.getByRole('button', { name: 'Apagar recebimento' }))
    expect(screen.getByText('Apagar Cliente X')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Só este mês' }))

    await vi.waitFor(() =>
      expect(salvarRecebimento).toHaveBeenCalledWith(
        { ...cliente, apagadoEm: '2026-12-11' },
        'este',
        '2026-12',
      ),
    )
    expect(await screen.findByText(/Recebimento apagado/)).toBeInTheDocument()
  })

  it('recusa ao salvar aparece sob o botão', async () => {
    const salvarRecebimento = vi.fn().mockRejectedValue(new Error('Não deu para gravar.'))
    renderRecebimento(
      '/lancar/recebimento?editar=rec-1&mes=2026-12',
      { recebimentos: [cliente] },
      { salvarRecebimento },
    )
    fireEvent.change(screen.getByLabelText('Todo dia'), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar recebimento' }))
    fireEvent.click(screen.getByRole('button', { name: 'Todos os meses' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para gravar.')
    expect(screen.getByRole('button', { name: 'Salvar recebimento' })).toBeEnabled()
  })
})
