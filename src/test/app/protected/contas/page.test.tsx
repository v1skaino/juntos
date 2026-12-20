import { fireEvent, screen, within } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ContasPage } from '@/app/protected/contas/page'
import { AvisoDesfazerProvider } from '@/shared/components/contas/aviso-desfazer'
import type { AcoesContas } from '@/shared/contexts/contas/context'
import { SpreadsheetContext } from '@/shared/contexts/spreadsheet/context'
import type { SpreadsheetContextValue } from '@/shared/contexts/spreadsheet/types'
import type { DadosContas } from '@/shared/domain/contas/types'
import { useCena } from '@/shared/hooks/use-cena'
import { esquecerAcessoDoCasal } from '@/shared/hooks/use-pessoas-do-casal'
import { driveService } from '@/shared/service/drive/service'
import { renderComContas } from '@/test/helpers/render-com-contas'
import {
  umaCategoria,
  umaConta,
  umaEmpresa,
  umaEntrada,
  umCartao,
  umPagamento,
  umRecebimento,
} from '@/test/shared/domain/contas/dados-de-teste'

vi.mock('@/shared/hooks/use-cena', () => ({ useCena: vi.fn() }))
vi.mock('@/shared/service/drive/service', () => ({
  driveService: { listPeople: vi.fn() },
}))

const HOJE = new Date(2026, 11, 11, 10, 0, 0)

function Local() {
  const { pathname, search } = useLocation()
  return <div data-testid="local">{pathname + search}</div>
}

function renderContas(
  dados: Partial<DadosContas> = {},
  acoes: Partial<AcoesContas> = {},
  rota = '/contas',
) {
  return renderComContas(
    <AvisoDesfazerProvider>
      <Routes>
        <Route path="/contas" element={<ContasPage />} />
        <Route path="*" element={<Local />} />
      </Routes>
    </AvisoDesfazerProvider>,
    { dados, acoes, rota, email: 'lucas@x.com' },
  )
}

function linha(nome: string): HTMLElement {
  const botao = screen.getByText(nome).closest('button') as HTMLElement
  return botao.parentElement as HTMLElement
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
const internet = umaConta({
  id: 'internet',
  descricao: 'Internet',
  valorTotal: 12000,
  data: '2026-12-08',
})
const aluguel = umaConta({
  id: 'aluguel',
  descricao: 'Aluguel',
  valorTotal: 180000,
  data: '2026-12-05',
})
const carro = umaConta({
  id: 'carro',
  descricao: 'Carro',
  tipo: 'parcelada',
  valorTotal: 115000 * 48,
  parcelas: 48,
  data: '2026-05-20',
  jaPagas: 0,
})

function dadosDoMes(): Partial<DadosContas> {
  return {
    config: { saldoInicial: 0, dataInicio: '2026-01-01' },
    categorias: [casa],
    contas: [luz, internet, aluguel, carro],
    excecoes: [aumentoDaLuz],
    empresas: [umaEmpresa({ nome: 'Lucas MEI', dasValor: 8000, dasDesde: '2026-12' })],
    pagamentos: [
      umPagamento({
        id: 'pag-aluguel',
        alvo: { tipo: 'parcela', contaId: 'aluguel', indice: 1 },
        valor: 180000,
        data: '2026-12-04',
        quem: 'yasmin@x.com',
      }),
    ],
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(HOJE)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('ContasPage', () => {
  it('declara a pose topo e mostra Falta pagar, já pagos e o seletor de abas', () => {
    renderContas(dadosDoMes())
    expect(useCena).toHaveBeenCalledWith('topo')
    expect(screen.getByRole('heading', { name: 'Contas' })).toBeInTheDocument()
    expect(screen.getByText('Dezembro ▾')).toBeInTheDocument()
    expect(screen.getByText('Falta pagar')).toBeInTheDocument()
    // Luz 241 + Internet 120 + DAS 80 + Carro 1.150 = 1.591
    expect(screen.getByText('R$ 1.591,00')).toBeInTheDocument()
    expect(screen.getByText('R$ 1.800,00 já pagos · 1 de 5')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'A pagar' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Entradas' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dívidas' })).toBeInTheDocument()
  })

  it('A pagar lista dia, nome, situação, dono e valor', () => {
    renderContas(dadosDoMes())
    const carroLinha = within(linha('Carro'))
    expect(carroLinha.getByText('20')).toBeInTheDocument()
    expect(carroLinha.getByText('parcela 8 de 48')).toBeInTheDocument()
    expect(carroLinha.getByText('junto$')).toBeInTheDocument()
    expect(carroLinha.getByText('R$ 1.150,00')).toBeInTheDocument()

    const das = within(linha('DAS Lucas MEI'))
    expect(das.getByText('imposto')).toBeInTheDocument()
    expect(das.getByText('Lucas')).toBeInTheDocument()
  })

  it('situação mostra vencida, vence em N dias e N% acima da média', () => {
    renderContas(dadosDoMes())
    expect(within(linha('Internet')).getByText('vencida · Contas da casa')).toHaveClass(
      'text-vencida',
    )
    expect(within(linha('Luz')).getByText('vence em 4 dias · 34% acima')).toBeInTheDocument()
  })

  it('quadradinho marca paga pelo valor previsto na data de hoje', () => {
    const pagarParcela = vi.fn().mockResolvedValue(undefined)
    renderContas(dadosDoMes(), { pagarParcela })
    fireEvent.click(within(linha('Luz')).getByRole('button', { name: 'Marcar como paga' }))
    expect(pagarParcela).toHaveBeenCalledWith(
      expect.objectContaining({ contaId: 'luz', indice: 4, valor: 24100 }),
      24100,
      '2026-12-11',
    )
  })

  it('erro ao marcar aparece abaixo da linha e dá para tentar de novo', async () => {
    const pagarParcela = vi.fn().mockRejectedValue(new Error('Essa conta já está paga.'))
    renderContas(dadosDoMes(), { pagarParcela })
    const botao = within(linha('Luz')).getByRole('button', { name: 'Marcar como paga' })
    fireEvent.click(botao)
    expect(await screen.findByRole('alert')).toHaveTextContent('Essa conta já está paga.')
    expect(botao).not.toBeDisabled()
  })

  it('pagas ficam esmaecidas no fim com paga por {pessoa}', () => {
    renderContas(dadosDoMes())
    const nomes = screen
      .getAllByRole('button', { name: /Marcar como paga|Paga/ })
      .map((b) => b.parentElement?.querySelector('.truncate')?.textContent)
    expect(nomes[nomes.length - 1]).toBe('Aluguel')
    const aluguelLinha = linha('Aluguel')
    expect(within(aluguelLinha).getByText('paga por Yasmin dia 4')).toHaveClass('text-paga')
    expect(screen.getByText('Aluguel').closest('button')).toHaveClass('opacity-55')
    expect(within(aluguelLinha).getByRole('button', { name: 'Paga' })).toHaveTextContent('✓')
  })

  it('desmarcar pagamento pelo quadradinho confirma e mostra Desfazer', async () => {
    const desmarcarPagamento = vi.fn().mockResolvedValue(undefined)
    renderContas(dadosDoMes(), { desmarcarPagamento })
    fireEvent.click(within(linha('Aluguel')).getByRole('button', { name: 'Paga' }))
    expect(screen.getByText('Desmarcar o pagamento de Aluguel?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Desmarcar' }))
    expect(desmarcarPagamento).toHaveBeenCalledWith('pag-aluguel')
    expect(await screen.findByRole('status')).toHaveTextContent('Pagamento desmarcado')
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeInTheDocument()
  })

  it('fatura do cartão entra na lista e leva para a fatura', () => {
    const compra = umaConta({
      id: 'compra',
      descricao: 'Mercado',
      valorTotal: 50000,
      data: '2026-12-01',
      cartaoId: 'cartao-1',
    })
    renderContas({ cartoes: [umCartao({ apelido: 'Nubank' })], contas: [compra] })
    expect(within(linha('Fatura Nubank')).getByText('vencida · cartão')).toBeInTheDocument()
    expect(screen.queryByText('Mercado')).not.toBeInTheDocument()
    fireEvent.click(screen.getByText('Fatura Nubank'))
    expect(screen.getByTestId('local')).toHaveTextContent('/cartoes/cartao-1/2026-12')
  })

  it.each([false, true])(
    'quadradinho da fatura (paga: %s) abre o pagamento da fatura sem pagar direto',
    async (paga) => {
      const pagarFatura = vi.fn().mockResolvedValue(undefined)
      const desmarcarPagamento = vi.fn().mockResolvedValue(undefined)
      const compra = umaConta({
        id: 'compra',
        descricao: 'Mercado',
        valorTotal: 50000,
        data: '2026-12-01',
        cartaoId: 'cartao-1',
      })
      const pagamentos = paga
        ? [
            umPagamento({
              id: 'pag-fatura',
              alvo: { tipo: 'fatura', cartaoId: 'cartao-1', mes: '2026-12' },
              valor: 50000,
              data: '2026-12-10',
            }),
          ]
        : []
      renderContas(
        { cartoes: [umCartao({ apelido: 'Nubank' })], contas: [compra], pagamentos },
        { pagarFatura, desmarcarPagamento },
      )
      fireEvent.click(
        within(linha('Fatura Nubank')).getByRole('button', {
          name: paga ? 'Paga' : 'Marcar como paga',
        }),
      )
      expect(await screen.findByTestId('local')).toHaveTextContent(
        '/cartoes/cartao-1/2026-12?acao=pagar',
      )
      expect(pagarFatura).not.toHaveBeenCalled()
      expect(desmarcarPagamento).not.toHaveBeenCalled()
    },
  )

  it('tocar na conta abre o detalhe da parcela', () => {
    renderContas(dadosDoMes())
    fireEvent.click(screen.getByText('Carro'))
    expect(screen.getByTestId('local')).toHaveTextContent('/contas/carro?indice=8')
  })

  it('mês sem contas mostra o convite para lançar', () => {
    renderContas()
    expect(screen.getByText('R$ 0,00')).toBeInTheDocument()
    expect(screen.getByText('Nenhuma conta para pagar neste mês.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Lançar uma conta' }))
    expect(screen.getByTestId('local')).toHaveTextContent('/lancar/conta')
  })

  it('aba inicial pela busca ?aba= e trocar de mês recalcula', () => {
    renderContas(dadosDoMes(), {}, '/contas?aba=entradas')
    expect(screen.getByRole('button', { name: 'Entradas' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText('Falta pagar')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'A pagar' }))
    expect(screen.getByText('Falta pagar')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(screen.getByText('Janeiro 2027 ▾')).toBeInTheDocument()
    // Janeiro: Luz 180 + DAS 80 + Carro 1.150
    expect(screen.getByText('R$ 1.410,00')).toBeInTheDocument()
  })
})

describe('Contas — nome da outra pessoa do casal vem da lista do Drive', () => {
  const YASMIN = 'ysouza93@x.com'
  const planilha = {
    active: { id: 'sheet-nomes', name: 'Junto$', ownedByMe: true, modifiedTime: '' },
  } as unknown as SpreadsheetContextValue

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(HOJE)
    esquecerAcessoDoCasal()
    vi.mocked(driveService.listPeople).mockResolvedValue([
      { email: 'lucas@x.com', name: 'Lucas Viscaino' },
      { email: YASMIN, name: 'Yasmin Souza' },
    ] as Awaited<ReturnType<typeof driveService.listPeople>>)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  function renderComDrive(dados: Partial<DadosContas>, rota: string) {
    return renderComContas(
      <SpreadsheetContext.Provider value={planilha}>
        <Routes>
          <Route path="/contas" element={<ContasPage />} />
        </Routes>
      </SpreadsheetContext.Provider>,
      { dados, rota, email: 'lucas@x.com' },
    )
  }

  it('A pagar: "paga por Yasmin" e o dono "Yasmin", não o começo do e-mail', async () => {
    renderComDrive(
      {
        contas: [
          umaConta({ id: 'aluguel', descricao: 'Aluguel', data: '2026-12-05', dono: YASMIN }),
        ],
        pagamentos: [
          umPagamento({
            alvo: { tipo: 'parcela', contaId: 'aluguel', indice: 1 },
            data: '2026-12-05',
            quem: YASMIN,
          }),
        ],
      },
      '/contas',
    )
    expect(await screen.findByText('paga por Yasmin')).toBeInTheDocument()
    expect(within(linha('Aluguel')).getByText('Yasmin')).toBeInTheDocument()
    expect(screen.queryByText(/Ysouza93/)).not.toBeInTheDocument()
  })

  it('Entradas: o dono do recebimento e da entrada aparece como Yasmin', async () => {
    renderComDrive(
      {
        recebimentos: [umRecebimento({ descricao: 'Studio Lume', dia: 20, dono: YASMIN })],
        entradas: [umaEntrada({ descricao: 'Freela', data: '2026-12-05', dono: YASMIN })],
      },
      '/contas?aba=entradas&mes=2026-12',
    )
    expect(await screen.findByText('todo mês · Yasmin')).toBeInTheDocument()
    expect(screen.getByText('recebido · Yasmin')).toBeInTheDocument()
    expect(screen.queryByText(/Ysouza93/)).not.toBeInTheDocument()
  })
})
