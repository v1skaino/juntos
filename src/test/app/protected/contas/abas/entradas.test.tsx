import { fireEvent, screen, within } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ContasPage } from '@/app/protected/contas/page'
import type { AcoesContas } from '@/shared/contexts/contas/context'
import type { DadosContas } from '@/shared/domain/contas/types'
import { renderComContas } from '@/test/helpers/render-com-contas'
import {
  umaConta,
  umaEmpresa,
  umaEntrada,
  umaPessoa,
  umMovimentoDivida,
  umRecebimento,
} from '@/test/shared/domain/contas/dados-de-teste'

vi.mock('@/shared/hooks/use-cena', () => ({ useCena: vi.fn() }))

const HOJE = new Date(2026, 11, 11, 10, 0, 0)

function Local() {
  const { pathname, search } = useLocation()
  return <div data-testid="local">{pathname + search}</div>
}

function renderEntradas(dados: Partial<DadosContas> = {}, acoes: Partial<AcoesContas> = {}) {
  return renderComContas(
    <Routes>
      <Route path="/contas" element={<ContasPage />} />
      <Route path="*" element={<Local />} />
    </Routes>,
    { dados, acoes, rota: '/contas?aba=entradas&mes=2026-12', email: 'lucas@x.com' },
  )
}

function linha(nome: string): HTMLElement {
  const botao = screen.getByText(nome).closest('button') as HTMLElement
  return botao.parentElement as HTMLElement
}

const studio = umRecebimento({
  id: 'rec-studio',
  descricao: 'Studio Lume',
  dia: 5,
  dono: 'yasmin@x.com',
  empresaId: 'emp-1',
})
const cliente = umRecebimento({ id: 'rec-cliente', descricao: 'Cliente X', dia: 20, valor: 30000 })
const mae = umaPessoa({ id: 'mae', nome: 'Mãe da Yasmin' })
const emprestimoDaMae = umMovimentoDivida({
  id: 'emp-mae',
  pessoaId: 'mae',
  valor: 90000,
  parcelas: 3,
  primeiroVencimento: '2026-12-15',
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(HOJE)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Aba Entradas', () => {
  it('A receber mostra recebimentos do mês e atrasado em vinho', () => {
    renderEntradas({ recebimentos: [studio, cliente], empresas: [umaEmpresa()] })

    expect(screen.getByText('Falta receber')).toBeInTheDocument()
    expect(screen.getByText('R$ 1.800,00')).toBeInTheDocument()
    expect(screen.getByText('R$ 0,00 já recebidos')).toBeInTheDocument()

    const atrasado = screen.getByText('atrasado · com nota · Yasmin')
    expect(atrasado.className).toContain('text-vencida')
    expect(within(linha('Studio Lume')).getByText('5').className).toContain('text-vencida')
    expect(screen.getByText('todo mês · Lucas').className).not.toContain('text-vencida')
    expect(within(linha('Cliente X')).getByRole('button', { name: 'Recebi' })).toBeInTheDocument()
  })

  it('Recebi abre valor e data já preenchidos e chama receber', async () => {
    const receber = vi.fn().mockResolvedValue(undefined)
    renderEntradas({ recebimentos: [studio] }, { receber })

    fireEvent.click(within(linha('Studio Lume')).getByRole('button', { name: 'Recebi' }))
    const folha = screen.getByRole('dialog')
    expect(within(folha).getByLabelText('Valor recebido')).toHaveValue('1.500,00')
    expect(within(folha).getByLabelText(/^Data/)).toHaveValue('2026-12-11')

    fireEvent.click(within(folha).getByRole('button', { name: 'Confirmar' }))
    await vi.waitFor(() =>
      expect(receber).toHaveBeenCalledWith('rec-studio', '2026-12', 150000, '2026-12-11'),
    )
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('recusa do Recebi aparece sob o botão e a folha fica aberta', async () => {
    const receber = vi
      .fn()
      .mockRejectedValue(new Error('Esse recebimento já foi marcado neste mês.'))
    renderEntradas({ recebimentos: [studio] }, { receber })

    fireEvent.click(within(linha('Studio Lume')).getByRole('button', { name: 'Recebi' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Esse recebimento já foi marcado neste mês.',
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeEnabled()
  })

  it('devolução da Mãe aparece em A receber e Recebi chama devolucao', async () => {
    const devolucao = vi.fn().mockResolvedValue(undefined)
    renderEntradas({ pessoas: [mae], movimentosDivida: [emprestimoDaMae] }, { devolucao })

    expect(screen.getByText('parte deste mês do empréstimo')).toBeInTheDocument()
    fireEvent.click(within(linha('Mãe da Yasmin')).getByRole('button', { name: 'Recebi' }))
    const folha = screen.getByRole('dialog')
    expect(within(folha).getByLabelText('Valor recebido')).toHaveValue('300,00')

    fireEvent.click(within(folha).getByRole('button', { name: 'Confirmar' }))
    await vi.waitFor(() =>
      expect(devolucao).toHaveBeenCalledWith('mae', 30000, '2026-12-11', undefined, {
        sentido: 'devem',
        credor: 'lucas@x.com',
      }),
    )
  })

  it('devolução de quem deve aos dois pede a qual dívida ela se refere', async () => {
    const devolucao = vi.fn().mockResolvedValue(undefined)
    const daYasmin = umMovimentoDivida({
      id: 'emp-mae-y',
      pessoaId: 'mae',
      credor: 'yasmin@x.com',
      valor: 20000,
      parcelas: 2,
      primeiroVencimento: '2026-12-20',
    })
    renderEntradas({ pessoas: [mae], movimentosDivida: [emprestimoDaMae, daYasmin] }, { devolucao })

    fireEvent.click(within(linha('Mãe da Yasmin')).getByRole('button', { name: 'Recebi' }))
    const folha = screen.getByRole('dialog')
    expect(
      within(folha).getByText('Escolha a qual dívida essa devolução se refere.'),
    ).toBeInTheDocument()
    expect(within(folha).getByLabelText('Valor recebido')).toHaveValue('')
    expect(within(folha).getByRole('button', { name: 'Confirmar' })).toBeDisabled()

    fireEvent.click(within(folha).getByRole('button', { name: 'Para Yasmin · R$ 100,00' }))
    expect(within(folha).getByRole('button', { name: 'Confirmar' })).toBeEnabled()
    expect(within(folha).getByLabelText('Valor recebido')).toHaveValue('100,00')
    fireEvent.click(within(folha).getByRole('button', { name: 'Confirmar' }))
    await vi.waitFor(() =>
      expect(devolucao).toHaveBeenCalledWith('mae', 10000, '2026-12-11', undefined, {
        sentido: 'devem',
        credor: 'yasmin@x.com',
      }),
    )
  })

  it('Recebido lista entradas do mês com check', () => {
    renderEntradas({
      entradas: [
        umaEntrada({ id: 'sal', descricao: 'Salário', valor: 660000, data: '2026-12-05' }),
        umaEntrada({
          id: 'freela',
          descricao: 'Freela Agência X',
          valor: 390000,
          data: '2026-12-06',
          empresaId: 'emp-1',
        }),
        umaEntrada({ id: 'velha', descricao: 'De novembro', data: '2026-11-28' }),
      ],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'dev',
          pessoaId: 'mae',
          tipo: 'abatimento',
          valor: 5000,
          data: '2026-12-09',
        }),
      ],
      pessoas: [mae],
    })

    expect(screen.getByText('R$ 10.500,00 já recebidos')).toBeInTheDocument()
    expect(screen.getByText('recebido · Lucas')).toHaveClass('text-paga')
    expect(screen.getByText('recebido · com nota · Lucas')).toBeInTheDocument()
    expect(screen.getByText('recebido · devolução')).toBeInTheDocument()
    expect(screen.queryByText('De novembro')).not.toBeInTheDocument()
    const check = within(linha('Salário')).getByRole('button', { name: 'Recebido' })
    expect(check).toHaveAttribute('aria-pressed', 'true')
    expect(check).toHaveTextContent('✓')
  })

  it('o check de um recebimento fixo desmarca, com Desfazer', async () => {
    const salvarEntrada = vi.fn().mockResolvedValue(undefined)
    const marcada = umaEntrada({
      id: 'e-studio',
      descricao: 'Studio Lume',
      data: '2026-12-06',
      recebimentoId: 'rec-studio',
      mesRecebimento: '2026-12',
    })
    renderEntradas({ recebimentos: [studio], entradas: [marcada] }, { salvarEntrada })

    fireEvent.click(within(linha('Studio Lume')).getByRole('button', { name: 'Recebido' }))
    const folha = screen.getByRole('dialog', { name: 'Desmarcar recebimento' })
    expect(within(folha).getByText('Desmarcar recebimento')).toBeInTheDocument()
    expect(within(folha).getByText('Desmarcar o recebimento de Studio Lume?')).toBeInTheDocument()
    fireEvent.click(within(folha).getByRole('button', { name: 'Desmarcar' }))

    await vi.waitFor(() =>
      expect(salvarEntrada).toHaveBeenCalledWith({ ...marcada, apagadoEm: '2026-12-11' }),
    )
    expect(await screen.findByText(/Recebimento desmarcado/)).toBeInTheDocument()
  })

  it('tocar numa entrada abre o formulário dela; num recebimento, o dele no mês', () => {
    renderEntradas({
      recebimentos: [studio],
      entradas: [umaEntrada({ id: 'sal', descricao: 'Salário', data: '2026-12-05' })],
    })

    fireEvent.click(screen.getByText('Salário'))
    expect(screen.getByTestId('local')).toHaveTextContent('/lancar/entrada?editar=sal')
  })

  it('Recebido: devoluções num grupo próprio, e as entradas acima batem com o já recebidos', () => {
    renderEntradas({
      entradas: [
        umaEntrada({ id: 'sal', descricao: 'Salário', valor: 660000, data: '2026-12-05' }),
        umaEntrada({ id: 'freela', descricao: 'Freela', valor: 390000, data: '2026-12-10' }),
      ],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'dev',
          pessoaId: 'mae',
          tipo: 'abatimento',
          valor: 5000,
          data: '2026-12-09',
        }),
      ],
      pessoas: [mae],
    })

    expect(screen.getByText('R$ 10.500,00 já recebidos')).toBeInTheDocument()
    const recebido = screen.getByRole('region', { name: 'Recebido' })
    const entradas = within(recebido).getAllByRole('button', { name: 'Recebido' })
    expect(entradas).toHaveLength(2)

    const devolucoes = screen.getByRole('region', { name: 'Devoluções' })
    expect(within(devolucoes).getByText('Devoluções')).toBeInTheDocument()
    expect(within(devolucoes).getByText('Mãe da Yasmin')).toBeInTheDocument()
    expect(within(recebido).queryByText('Mãe da Yasmin')).not.toBeInTheDocument()
  })

  it('recebimento apagado "Só este mês" aparece como não vem este mês, com Voltar a receber', async () => {
    const retomarRecebimento = vi.fn().mockResolvedValue(undefined)
    const naoVem = umRecebimento({
      descricao: 'Studio Lume',
      valoresPorMes: [{ mes: '2026-12', valor: 0 }],
    })
    renderEntradas({ recebimentos: [naoVem] }, { retomarRecebimento })

    expect(screen.getByText('não vem este mês · Lucas')).toBeInTheDocument()
    expect(screen.queryByText(/pausado/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Recebi' })).not.toBeInTheDocument()
    fireEvent.click(within(linha('Studio Lume')).getByRole('button', { name: 'Voltar a receber' }))
    await vi.waitFor(() => expect(retomarRecebimento).toHaveBeenCalledWith('rec-1', '2026-12'))
  })

  it('recebimento pausado aparece com Retomar', async () => {
    const retomarRecebimento = vi.fn().mockResolvedValue(undefined)
    const pausado = umRecebimento({
      descricao: 'Aluguel do quarto',
      pausas: [{ desde: '2026-11' }],
    })
    renderEntradas({ recebimentos: [pausado] }, { retomarRecebimento })

    expect(screen.getByText('pausado · Lucas')).toBeInTheDocument()
    fireEvent.click(within(linha('Aluguel do quarto')).getByRole('button', { name: 'Retomar' }))
    await vi.waitFor(() => expect(retomarRecebimento).toHaveBeenCalledWith('rec-1', '2026-12'))
  })

  it('salário de dezembro recebido em 02/01: aparece em dez sem contar no já recebido', () => {
    const salarioFixo = umRecebimento({ id: 'rec-sal', descricao: 'Salário', dia: 5 })
    const recebidoEmJaneiro = umaEntrada({
      id: 'e-sal',
      descricao: 'Salário',
      valor: 150000,
      data: '2027-01-02',
      recebimentoId: 'rec-sal',
      mesRecebimento: '2026-12',
    })
    renderEntradas({ recebimentos: [salarioFixo], entradas: [recebidoEmJaneiro] })

    expect(screen.getByText('recebido em 02/01 · Lucas')).toBeInTheDocument()
    expect(screen.getByText('R$ 0,00 já recebidos')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Recebi' })).not.toBeInTheDocument()
  })

  it('devolução com parte atrasada de meses anteriores mostra quanto inclui', () => {
    const desdeNovembro = umMovimentoDivida({
      id: 'emp-nov',
      pessoaId: 'mae',
      valor: 90000,
      parcelas: 3,
      primeiroVencimento: '2026-11-15',
    })
    renderEntradas({
      config: { saldoInicial: 0, dataInicio: '2026-11-01' },
      pessoas: [mae],
      movimentosDivida: [desdeNovembro],
    })

    expect(
      screen.getByText('atrasado · parte deste mês do empréstimo · inclui R$ 300,00 atrasado'),
    ).toHaveClass('text-vencida')
    expect(within(linha('Mãe da Yasmin')).getByText('R$ 600,00')).toBeInTheDocument()
  })

  it('sem entradas mostra o convite', () => {
    renderEntradas({ contas: [umaConta()] })

    expect(screen.getByText('Nenhuma entrada neste mês.')).toBeInTheDocument()
    expect(screen.getByText('R$ 0,00 já recebidos')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Lançar uma entrada' }))
    expect(screen.getByTestId('local')).toHaveTextContent('/lancar/entrada')
  })
})
