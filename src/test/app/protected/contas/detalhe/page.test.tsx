import { fireEvent, screen, within } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DetalheContaPage } from '@/app/protected/contas/detalhe/page'
import { AvisoDesfazerProvider } from '@/shared/components/contas/aviso-desfazer'
import type { AcoesContas } from '@/shared/contexts/contas/context'
import * as comandos from '@/shared/domain/contas/comandos'
import type { DadosContas } from '@/shared/domain/contas/types'
import { useCena } from '@/shared/hooks/use-cena'
import { renderComContas } from '@/test/helpers/render-com-contas'
import {
  dadosVazios,
  umaCategoria,
  umaConta,
  umaEmpresa,
  umCartao,
  umPagamento,
} from '@/test/shared/domain/contas/dados-de-teste'

vi.mock('@/shared/hooks/use-cena', () => ({ useCena: vi.fn() }))

const HOJE = new Date(2026, 11, 11, 10, 0, 0)

function Local() {
  const { pathname, search } = useLocation()
  return <div data-testid="local">{pathname + search}</div>
}

function renderDetalhe(
  rota: string,
  dados: Partial<DadosContas>,
  acoes: Partial<AcoesContas> = {},
) {
  return renderComContas(
    <AvisoDesfazerProvider>
      <Routes>
        <Route path="/contas/:contaId" element={<DetalheContaPage />} />
        <Route path="*" element={<Local />} />
      </Routes>
    </AvisoDesfazerProvider>,
    { dados, acoes, rota },
  )
}

const casa = umaCategoria({ id: 'cat-casa', nome: 'Contas da casa' })
const luz = umaConta({
  id: 'luz',
  descricao: 'Luz',
  tipo: 'assinatura',
  valorTotal: 18000,
  data: '2026-09-15',
})
const aumentoDaLuz = {
  id: 'e-luz',
  criadoEm: '2026-12-01',
  criadoPor: 'lucas@x.com',
  contaId: 'luz',
  indice: 4,
  valor: 24100,
}
const armario = umaConta({
  id: 'armario',
  descricao: 'Armário',
  tipo: 'parcelada',
  valorTotal: 600000,
  parcelas: 6,
  data: '2026-11-20',
})
const nubank = umCartao({ id: 'nubank', apelido: 'Nubank', diaFechamento: 3, diaVencimento: 10 })
const inter = umCartao({ id: 'inter', apelido: 'Inter', dono: 'yasmin@x.com' })

function dadosDaLuz(mudancas: Partial<DadosContas> = {}): Partial<DadosContas> {
  return {
    config: { saldoInicial: 0, dataInicio: '2026-01-01' },
    categorias: [casa],
    contas: [luz, armario],
    excecoes: [aumentoDaLuz],
    cartoes: [nubank, inter],
    ...mudancas,
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(HOJE)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('DetalheContaPage', () => {
  it('mostra valor, vencimento, categoria, dono, Editar e o histórico com o acima da média', () => {
    renderDetalhe('/contas/luz?indice=4', dadosDaLuz())
    expect(useCena).toHaveBeenCalledWith('topo')
    expect(screen.getByRole('heading', { name: 'Luz' })).toBeInTheDocument()
    expect(screen.getByText('R$ 241,00')).toBeInTheDocument()
    expect(screen.getByText('Vence 15/dez · Contas da casa · junto$')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Editar' })).toHaveAttribute(
      'href',
      '/lancar/conta?editar=luz&indice=4',
    )
    expect(screen.getByText('Novembro')).toBeInTheDocument()
    expect(screen.getByText('Outubro')).toBeInTheDocument()
    expect(screen.getByText('Setembro')).toBeInTheDocument()
    expect(screen.getAllByText('R$ 180,00')).toHaveLength(3)
    expect(screen.getByText('Este mês está 34% acima da média dos últimos 3.')).toBeInTheDocument()
  })

  it('detalhe: pagar R$ 250 numa de R$ 241 avisa R$ 9,00 a mais: entra como juros', () => {
    const pagarParcela = vi.fn().mockResolvedValue(undefined)
    renderDetalhe('/contas/luz?indice=4', dadosDaLuz(), { pagarParcela })
    expect(screen.getByLabelText('Valor pago')).toHaveValue('241,00')
    expect(screen.getByText('Pagou a mais vira juros; a menos vira desconto.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Valor pago'), { target: { value: '250' } })
    expect(screen.getByText('R$ 9,00 a mais: entra como juros.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Valor pago'), { target: { value: '230' } })
    expect(screen.getByText('R$ 11,00 a menos: entra como desconto.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Valor pago'), { target: { value: '250' } })
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como paga' }))
    expect(pagarParcela).toHaveBeenCalledWith(
      expect.objectContaining({ contaId: 'luz', indice: 4 }),
      25000,
      '2026-12-11',
    )
  })

  it('valor apagado bloqueia o Marcar como paga', () => {
    renderDetalhe('/contas/luz?indice=4', dadosDaLuz())
    fireEvent.change(screen.getByLabelText('Valor pago'), { target: { value: '' } })
    expect(screen.getByRole('button', { name: 'Marcar como paga' })).toBeDisabled()
  })

  it('pagar com cartão mostra cartão, vezes, total, aviso de juros e o que vai acontecer', () => {
    const pagarComCartao = vi.fn().mockResolvedValue(undefined)
    renderDetalhe('/contas/armario?indice=2', dadosDaLuz(), { pagarComCartao })
    fireEvent.click(screen.getByRole('button', { name: 'Pagar com cartão' }))

    expect(screen.getByRole('heading', { name: 'Pagar com cartão' })).toBeInTheDocument()
    expect(screen.getByText('Armário · parcela 2 de 6')).toBeInTheDocument()
    expect(screen.getByText('R$ 1.000,00')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nubank' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Inter' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Em quantas vezes'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Total no cartão'), { target: { value: '1.080,00' } })

    expect(screen.getByText('R$ 80,00 de juros por pagar no crédito.')).toBeInTheDocument()
    const acontecer = within(
      screen.getByRole('heading', { name: 'O que vai acontecer' }).parentElement as HTMLElement,
    )
    expect(
      acontecer.getByText('A parcela 2 de 6 de Armário fica paga, via cartão.'),
    ).toBeInTheDocument()
    // Compra hoje (11/12), depois do fechamento (3): fatura de janeiro.
    expect(
      acontecer.getByText('Entra no Nubank: 3x de R$ 360,00 a partir da fatura de janeiro.'),
    ).toBeInTheDocument()
    expect(acontecer.getByText('Os R$ 80,00 aparecem em Juros no Resumo.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(pagarComCartao).toHaveBeenCalledWith(
      expect.objectContaining({ contaId: 'armario', indice: 2 }),
      { cartaoId: 'nubank', vezes: 3, totalNoCartao: 108000, data: '2026-12-11' },
    )
  })

  it('pagar com cartão sem cartão cadastrado: o + Novo cartão tem alvo de toque de 44px', () => {
    renderDetalhe('/contas/luz?indice=4', dadosDaLuz({ cartoes: [] }))
    fireEvent.click(screen.getByRole('button', { name: 'Pagar com cartão' }))
    expect(screen.getByText(/Nenhum cartão cadastrado/)).toBeInTheDocument()
    const link = screen.getByRole('link', { name: '+ Novo cartão' })
    expect(link).toHaveAttribute('href', '/lancar/cartao')
    expect(link).toHaveClass('min-h-11')
  })

  it('pagar com cartão numa fatura já paga mostra a mensagem do domínio', async () => {
    const mensagem =
      'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.'
    const pagarComCartao = vi.fn().mockRejectedValue(new Error(mensagem))
    renderDetalhe('/contas/luz?indice=4', dadosDaLuz(), { pagarComCartao })
    fireEvent.click(screen.getByRole('button', { name: 'Pagar com cartão' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(mensagem)
    expect(screen.getByRole('button', { name: 'Confirmar' })).not.toBeDisabled()
    expect(screen.getByRole('heading', { name: 'Pagar com cartão' })).toBeInTheDocument()
  })

  it('desmarcar pagamento confirma e mostra Desfazer', async () => {
    const desmarcarPagamento = vi.fn().mockResolvedValue(undefined)
    const pagamento = umPagamento({
      id: 'pag-luz',
      alvo: { tipo: 'parcela', contaId: 'luz', indice: 4 },
      valor: 25000,
      data: '2026-12-10',
      quem: 'yasmin@x.com',
    })
    renderDetalhe('/contas/luz?indice=4', dadosDaLuz({ pagamentos: [pagamento] }), {
      desmarcarPagamento,
    })
    expect(screen.getByText('paga')).toBeInTheDocument()
    expect(
      screen.getByText('Paga por Yasmin dia 10/12 · R$ 250,00 · R$ 9,00 de juros'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Desmarcar pagamento' }))
    expect(screen.getByText('Desmarcar o pagamento de Luz?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Desmarcar' }))
    expect(desmarcarPagamento).toHaveBeenCalledWith('pag-luz')
    expect(await screen.findByRole('status')).toHaveTextContent('Pagamento desmarcado')
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeInTheDocument()
  })

  it('apagar parcelada pergunta o escopo e mostra Desfazer', async () => {
    const apagarConta = vi.fn().mockResolvedValue(undefined)
    renderDetalhe('/contas/armario?indice=2', dadosDaLuz(), { apagarConta })
    fireEvent.click(screen.getByRole('button', { name: 'Apagar conta' }))
    fireEvent.click(screen.getByRole('button', { name: 'Este e os próximos' }))
    expect(apagarConta).toHaveBeenCalledWith('armario', 'proximos', 2)
    expect(await screen.findByRole('status')).toHaveTextContent('Conta apagada')
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeInTheDocument()
    expect(await screen.findByTestId('local')).toHaveTextContent('/contas?mes=2026-12')
  })

  it('apagar à vista confirma sem perguntar o escopo', async () => {
    const apagarConta = vi.fn().mockResolvedValue(undefined)
    const geladeira = umaConta({ id: 'geladeira', descricao: 'Geladeira', data: '2026-12-20' })
    renderDetalhe('/contas/geladeira', dadosDaLuz({ contas: [geladeira] }), { apagarConta })
    fireEvent.click(screen.getByRole('button', { name: 'Apagar conta' }))
    expect(screen.queryByRole('button', { name: 'Só este mês' })).not.toBeInTheDocument()
    expect(screen.getByText('Apagar Geladeira?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    expect(apagarConta).toHaveBeenCalledWith('geladeira', 'todos', 1)
    expect(await screen.findByRole('status')).toHaveTextContent('Conta apagada')
  })

  it('apagar a compra (pago com cartão) é recusado com Desmarque o pagamento da conta de origem primeiro.', async () => {
    const gerada = umaConta({
      id: 'gerada',
      descricao: 'Luz (pago com cartão)',
      data: '2026-12-11',
      cartaoId: 'nubank',
    })
    const viaCartao = umPagamento({
      id: 'pag-via',
      alvo: { tipo: 'parcela', contaId: 'luz', indice: 4 },
      valor: 0,
      viaCartaoContaId: 'gerada',
      jurosMarcados: 0,
    })
    const dados = dadosDaLuz({ contas: [luz, gerada], pagamentos: [viaCartao] })
    // A ação roda o comando de verdade do domínio, como o provider faz.
    const apagarConta = vi.fn(
      async (id: string, escopo?: 'este' | 'proximos' | 'todos', indice?: number) => {
        const agora = { hoje: '2026-12-11', quem: 'lucas@x.com', id: () => 'novo' }
        comandos.apagarConta(dadosVazios(dados), id, escopo, indice, agora)
      },
    )
    renderDetalhe('/contas/gerada', dados, { apagarConta })
    expect(screen.getByText('Esta compra é paga junto com a fatura do cartão.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Apagar conta' }))
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Desmarque o pagamento da conta de origem primeiro.',
    )
    expect(screen.getByRole('heading', { name: 'Luz (pago com cartão)' })).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('DAS não tem Editar e leva para a empresa', () => {
    renderDetalhe('/contas/das:emp-1', {
      ...dadosDaLuz(),
      empresas: [umaEmpresa({ nome: 'Lucas MEI', dasValor: 8000, dasDesde: '2026-12' })],
    })
    expect(screen.getByRole('heading', { name: 'DAS Lucas MEI' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver empresa' })).toHaveAttribute(
      'href',
      '/ajustes/empresa',
    )
  })

  it('conta que não existe mostra que não foi encontrada', () => {
    renderDetalhe('/contas/nada', dadosDaLuz())
    expect(screen.getByText('Conta não encontrada.')).toBeInTheDocument()
  })
})
