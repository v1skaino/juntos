import { fireEvent, screen, within } from '@testing-library/react'
import type { ReactElement } from 'react'
import { Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { chaveDaDivida } from '@/app/protected/dividas/hook'
import { ResumoPage } from '@/app/protected/resumo/page'
import { CenaContext, type CenaContextValue } from '@/shared/contexts/cena/context'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import { resumoDoMes } from '@/shared/domain/contas/resumo'
import type { DadosContas } from '@/shared/domain/contas/types'
import { renderComContas } from '@/test/helpers/render-com-contas'
import {
  dadosVazios,
  umaCategoria,
  umaConta,
  umaEmpresa,
  umaEntrada,
  umaExcecao,
  umaPessoa,
  umCartao,
  umMovimentoDivida,
  umPagamento,
  umRecebimento,
} from '@/test/shared/domain/contas/dados-de-teste'

const relogio = vi.hoisted(() => ({ hoje: '2026-12-19' }))
vi.mock('@/shared/utils/hoje-local', () => ({ hojeLocal: () => relogio.hoje }))

const LUCAS = 'lucas@x.com'
const YASMIN = 'yasmin@x.com'

// Um mês com um pouco de tudo: entradas dos dois, aluguel (junto$) pago com
// juros, mercado da Yasmin pago, luz vencida, compra vencida no Inter da
// Yasmin e compra na fatura fechada do Nubank do Lucas.
function dadosDoMes(): Partial<DadosContas> {
  return {
    config: { saldoInicial: 100000, dataInicio: '2026-11-01' },
    categorias: [
      umaCategoria({ id: 'cat-casa', nome: 'Moradia' }),
      umaCategoria({ id: 'cat-mercado', nome: 'Mercado' }),
      umaCategoria({ id: 'cat-lazer', nome: 'Lazer' }),
      umaCategoria({ id: 'cat-salario', nome: 'Salário', tipo: 'entrada' }),
    ],
    entradas: [
      umaEntrada({
        id: 'e-l',
        valor: 500000,
        data: '2026-12-05',
        dono: LUCAS,
        categoriaId: 'cat-salario',
      }),
      umaEntrada({
        id: 'e-y',
        valor: 300000,
        data: '2026-12-06',
        dono: YASMIN,
        categoriaId: 'cat-salario',
      }),
    ],
    cartoes: [
      umCartao({
        id: 'cartao-y',
        apelido: 'Inter',
        dono: YASMIN,
        diaFechamento: 3,
        diaVencimento: 10,
      }),
      umCartao({
        id: 'cartao-l',
        apelido: 'Nubank',
        dono: LUCAS,
        diaFechamento: 15,
        diaVencimento: 25,
        limite: 800000,
      }),
    ],
    contas: [
      umaConta({
        id: 'aluguel',
        descricao: 'Aluguel',
        valorTotal: 200000,
        data: '2026-12-05',
        dono: 'junto',
        categoriaId: 'cat-casa',
      }),
      umaConta({
        id: 'mercado',
        descricao: 'Feira',
        valorTotal: 50000,
        data: '2026-12-08',
        dono: YASMIN,
        categoriaId: 'cat-mercado',
      }),
      umaConta({
        id: 'luz',
        descricao: 'Luz',
        valorTotal: 24100,
        data: '2026-12-11',
        dono: 'junto',
        categoriaId: 'cat-casa',
      }),
      umaConta({
        id: 'cinema',
        descricao: 'Cinema',
        valorTotal: 12000,
        data: '2026-11-20',
        dono: YASMIN,
        categoriaId: 'cat-lazer',
        cartaoId: 'cartao-y',
      }),
      umaConta({
        id: 'jogo',
        descricao: 'Jogo',
        valorTotal: 8000,
        data: '2026-12-01',
        dono: LUCAS,
        categoriaId: 'cat-lazer',
        cartaoId: 'cartao-l',
      }),
    ],
    pagamentos: [
      umPagamento({
        id: 'p-aluguel',
        alvo: { tipo: 'parcela', contaId: 'aluguel', indice: 1 },
        valor: 210000,
        data: '2026-12-05',
      }),
      umPagamento({
        id: 'p-mercado',
        alvo: { tipo: 'parcela', contaId: 'mercado', indice: 1 },
        valor: 50000,
        data: '2026-12-08',
        quem: YASMIN,
      }),
    ],
  }
}

function renderResumo(
  dados: Partial<DadosContas> = dadosDoMes(),
  ui: ReactElement = <ResumoPage />,
) {
  return renderComContas(ui, { dados })
}

function secao(titulo: string): HTMLElement {
  const heading = screen.getByRole('heading', { name: new RegExp(`^${titulo}`) })
  return heading.closest('section') as HTMLElement
}

describe('ResumoPage', () => {
  beforeEach(() => {
    relogio.hoje = '2026-12-19'
  })

  it('declara a pose topo', () => {
    const setPose = vi.fn()
    const cena = { setPose } as unknown as CenaContextValue
    renderResumo(
      dadosDoMes(),
      <CenaContext.Provider value={cena}>
        <ResumoPage />
      </CenaContext.Provider>,
    )
    expect(setPose).toHaveBeenCalledWith('topo')
  })

  it('mostra Saldo do mês, Entrou e Saiu do resumoDoMes', () => {
    renderResumo()
    const resumo = resumoDoMes(dadosVazios(dadosDoMes()), '2026-12', 'casal', '2026-12-19')

    expect(screen.getByText('Saldo do mês')).toBeInTheDocument()
    expect(screen.getByText(`+ ${formatarReais(resumo.saldoMes)}`)).toBeInTheDocument()
    expect(screen.getByText('+ R$ 5.400,00')).toBeInTheDocument()
    expect(screen.getByText('Entrou R$ 8.000,00')).toBeInTheDocument()
    expect(screen.getByText('Saiu R$ 2.600,00')).toBeInTheDocument()
  })

  it('seletor Casal | Lucas | Yasmin | junto$ troca a visão', () => {
    renderResumo()
    const grupo = screen.getByRole('group')
    const botoes = within(grupo).getAllByRole('button')
    expect(botoes.map((b) => b.textContent)).toEqual(['Casal', 'Lucas', 'Yasmin', 'junto$'])
    expect(within(grupo).getByRole('button', { name: 'Casal' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(within(grupo).getByRole('button', { name: 'Yasmin' }))
    expect(within(grupo).getByRole('button', { name: 'Yasmin' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByText('Do que entrou para Yasmin, sobrou')).toBeInTheDocument()
    expect(screen.getByText('+ R$ 2.500,00')).toBeInTheDocument()
    expect(screen.getByText('Entrou R$ 3.000,00')).toBeInTheDocument()
    expect(screen.getByText('Gastou R$ 500,00')).toBeInTheDocument()

    fireEvent.click(within(grupo).getByRole('button', { name: 'junto$' }))
    const cabecalho = screen.getByText('Saiu do casal').closest('header') as HTMLElement
    expect(within(cabecalho).getByText('R$ 2.100,00')).toBeInTheDocument()
    expect(within(cabecalho).getByText('Moradia')).toBeInTheDocument()
  })

  it('saldo acumulado só na visão Casal', () => {
    renderResumo()
    const resumo = resumoDoMes(dadosVazios(dadosDoMes()), '2026-12', 'casal', '2026-12-19')
    const acumulado = secao('Saldo acumulado')
    expect(
      within(acumulado).getByText(formatarReais(resumo.saldoAcumulado ?? -1)),
    ).toBeInTheDocument()
    expect(within(acumulado).getByText('R$ 6.400,00')).toBeInTheDocument()

    const barras = within(acumulado).getAllByRole('listitem')
    expect(barras.map((b) => b.getAttribute('aria-label'))).toEqual([
      'jul: R$ 0,00',
      'ago: R$ 0,00',
      'set: R$ 0,00',
      'out: R$ 0,00',
      'nov: R$ 0,00',
      'dez: R$ 5.400,00',
    ])

    fireEvent.click(screen.getByRole('button', { name: 'Lucas' }))
    expect(screen.queryByRole('heading', { name: /^Saldo acumulado/ })).not.toBeInTheDocument()
  })

  it('atenção lista vencidas, fatura a vencer e DASN com o valor', () => {
    const { unmount } = renderResumo()
    const atencao = secao('Precisa de atenção')
    const luz = within(atencao).getByText('Luz').closest('li') as HTMLElement
    expect(luz).toHaveTextContent('venceu dia 11')
    expect(luz).toHaveTextContent('R$ 241,00')

    const inter = within(atencao).getByText('Fatura Inter de Yasmin').closest('li') as HTMLElement
    expect(inter).toHaveTextContent('venceu dia 10')
    expect(inter).toHaveTextContent('R$ 120,00')

    const nubank = within(atencao).getByText('Fatura Nubank de Lucas').closest('li') as HTMLElement
    expect(nubank).toHaveTextContent('vence dia 25')
    expect(nubank).toHaveTextContent('R$ 80,00')
    unmount()

    relogio.hoje = '2027-01-10'
    renderResumo(
      dadosVazios({
        config: { saldoInicial: 0, dataInicio: '2026-12-01' },
        empresas: [umaEmpresa({ nome: 'Lucas Dev', dasDesde: '2026-12' })],
      }),
    )
    const dasn = within(secao('Precisa de atenção')).getByText('DASN-SIMEI 2026: entregue?')
    expect(dasn.closest('li')).toHaveTextContent('Lucas Dev')
  })

  it('atenção: tocar em cada item leva à tela dele', () => {
    const { unmount } = renderResumo({
      ...dadosDoMes(),
      recebimentos: [umRecebimento({ id: 'rec-1', descricao: 'Cliente X', dia: 5, dono: LUCAS })],
      pessoas: [umaPessoa({ id: 'mae', nome: 'Mãe' })],
      movimentosDivida: [
        umMovimentoDivida({
          pessoaId: 'mae',
          sentido: 'devem',
          valor: 20000,
          parcelas: 2,
          primeiroVencimento: '2026-12-10',
          credor: LUCAS,
        }),
      ],
    })
    const atencao = secao('Precisa de atenção')
    const link = (nome: RegExp) => within(atencao).getByRole('link', { name: nome })
    expect(link(/^Luz/)).toHaveAttribute('href', '/contas/luz?indice=1')
    expect(link(/^Fatura Inter de Yasmin/)).toHaveAttribute('href', '/cartoes/cartao-y/2026-12')
    expect(link(/^Fatura Nubank de Lucas/)).toHaveAttribute('href', '/cartoes/cartao-l/2026-12')
    expect(link(/^Cliente X/)).toHaveAttribute('href', '/contas?aba=entradas&mes=2026-12')
    expect(link(/^Mãe deve pra Lucas/)).toHaveAttribute(
      'href',
      `/dividas/${chaveDaDivida({ pessoaId: 'mae', sentido: 'devem', credor: LUCAS })}`,
    )
    expect(link(/^Luz/)).toHaveClass('min-h-11')
    unmount()

    relogio.hoje = '2027-01-10'
    renderResumo(
      dadosVazios({
        config: { saldoInicial: 0, dataInicio: '2026-12-01' },
        empresas: [umaEmpresa({ nome: 'Lucas Dev', dasDesde: '2026-12' })],
      }),
    )
    expect(
      within(secao('Precisa de atenção')).getByRole('link', { name: /^DASN-SIMEI 2026/ }),
    ).toHaveAttribute('href', '/ajustes/empresa')
  })

  it('atenção: título e link de cada conta vencida, recebimento, devolução e crítica', () => {
    renderResumo({
      config: { saldoInicial: 0, dataInicio: '2026-11-01' },
      categorias: [umaCategoria({ id: 'cat-saude', nome: 'Saúde' })],
      contas: [
        // Assinatura com novembro e dezembro vencidos (dezembro mais caro).
        umaConta({
          id: 'academia',
          descricao: 'Academia',
          tipo: 'assinatura',
          valorTotal: 10000,
          data: '2026-11-10',
          categoriaId: 'cat-saude',
        }),
      ],
      excecoes: [umaExcecao({ contaId: 'academia', indice: 2, valor: 15000 })],
      empresas: [umaEmpresa({ id: 'emp-1', nome: 'Lucas Dev', dasDia: 15, dasDesde: '2026-11' })],
      recebimentos: [
        umRecebimento({ id: 'rec-1', descricao: 'Cliente X', dia: 5, desdeMes: '2026-11' }),
      ],
      pessoas: [umaPessoa({ id: 'mae', nome: 'Mãe' })],
      movimentosDivida: [
        umMovimentoDivida({
          pessoaId: 'mae',
          valor: 20000,
          parcelas: 2,
          primeiroVencimento: '2026-12-10',
          credor: LUCAS,
        }),
      ],
    })
    const atencao = secao('Precisa de atenção')
    const hrefs = (nome: RegExp) =>
      within(atencao)
        .getAllByRole('link', { name: nome })
        .map((l) => l.getAttribute('href'))

    expect(hrefs(/^Academia/)).toEqual(['/contas/academia?indice=1', '/contas/academia?indice=2'])
    const das = `/contas/${encodeURIComponent('das:emp-1')}`
    expect(hrefs(/^DAS Lucas Dev/)).toEqual([`${das}?indice=1`, `${das}?indice=2`])
    expect(hrefs(/^Cliente X/)).toEqual([
      '/contas?aba=entradas&mes=2026-11',
      '/contas?aba=entradas&mes=2026-12',
    ])
    expect(hrefs(/^Mãe deve pra Lucas/)).toEqual([
      `/dividas/${chaveDaDivida({ pessoaId: 'mae', sentido: 'devem', credor: LUCAS })}`,
    ])

    // Críticas (a conta e a categoria): só aviso, com o nome e sem link.
    const criticas = within(atencao)
      .getAllByText('50% acima da média')
      .map((t) => t.closest('li') as HTMLElement)
    expect(criticas.map((li) => li.textContent)).toEqual([
      expect.stringContaining('Academia'),
      expect.stringContaining('Saúde'),
    ])
    for (const li of criticas) expect(within(li).queryByRole('link')).not.toBeInTheDocument()
  })

  it('cartão de um e-mail de fora do casal usa o primeiro nome do e-mail', () => {
    renderResumo({
      ...dadosDoMes(),
      cartoes: [
        ...(dadosDoMes().cartoes ?? []),
        umCartao({ id: 'cartao-a', apelido: 'Visa', dono: 'ana.paula@x.com' }),
      ],
    })
    expect(within(secao('Cartões')).getByRole('link', { name: /Visa de Ana/ })).toBeInTheDocument()
    expect(screen.queryByText(/Ana\.paula/)).not.toBeInTheDocument()
  })

  it('cartão mostra situação, valor da fatura e limite livre e leva a /cartoes/:id/:mes', () => {
    renderResumo()
    const cartoes = secao('Cartões')
    const inter = within(cartoes).getByRole('link', { name: /Inter de Yasmin/ })
    expect(inter).toHaveAttribute('href', '/cartoes/cartao-y/2026-12')
    expect(inter).toHaveTextContent('vencida')
    expect(inter).toHaveTextContent('Fatura R$ 120,00')
    expect(inter).toHaveTextContent('R$ 4.880,00 livres de R$ 5.000,00')

    const nubank = within(cartoes).getByRole('link', { name: /Nubank de Lucas/ })
    expect(nubank).toHaveAttribute('href', '/cartoes/cartao-l/2026-12')
    expect(nubank).toHaveTextContent('fechada, vence dia 25')
    expect(nubank).toHaveTextContent('R$ 7.920,00 livres de R$ 8.000,00')
    expect(within(nubank).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
  })

  it('cartões na visão de cada um: só os com parte dela na fatura, com a parte e o total', () => {
    const base = dadosDoMes()
    renderResumo({
      ...base,
      contas: [
        ...(base.contas ?? []),
        // Compra da Yasmin no Nubank do Lucas e do junto$ no Inter da Yasmin.
        umaConta({
          id: 'livro',
          descricao: 'Livro',
          valorTotal: 3000,
          data: '2026-12-01',
          dono: YASMIN,
          categoriaId: 'cat-lazer',
          cartaoId: 'cartao-l',
        }),
        umaConta({
          id: 'farmacia',
          descricao: 'Farmácia',
          valorTotal: 2000,
          data: '2026-11-25',
          dono: 'junto',
          categoriaId: 'cat-casa',
          cartaoId: 'cartao-y',
        }),
      ],
    })
    const cartao = (nome: RegExp) => within(secao('Cartões')).queryByRole('link', { name: nome })

    // Casal: a fatura inteira.
    expect(cartao(/Nubank de Lucas/)).toHaveTextContent('Fatura R$ 110,00')
    expect(cartao(/Nubank de Lucas/)).not.toHaveTextContent('de R$ 110,00')

    fireEvent.click(screen.getByRole('button', { name: 'Yasmin' }))
    expect(cartao(/Nubank de Lucas/)).toHaveTextContent('Fatura R$ 30,00de R$ 110,00')
    expect(cartao(/Inter de Yasmin/)).toHaveTextContent('Fatura R$ 120,00de R$ 140,00')

    fireEvent.click(screen.getByRole('button', { name: 'Lucas' }))
    expect(cartao(/Nubank de Lucas/)).toHaveTextContent('Fatura R$ 80,00de R$ 110,00')
    expect(cartao(/Inter de Yasmin/)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'junto$' }))
    expect(cartao(/Inter de Yasmin/)).toHaveTextContent('Fatura R$ 20,00de R$ 140,00')
    expect(cartao(/Nubank de Lucas/)).not.toBeInTheDocument()
  })

  it('junto$: cabeçalho é o que saiu do casal e as categorias dizem que são por competência', () => {
    renderResumo()
    expect(screen.getByRole('heading', { name: 'Por categoria' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'junto$' }))
    const resumo = resumoDoMes(dadosVazios(dadosDoMes()), '2026-12', 'junto', '2026-12-19')
    const cabecalho = screen.getByText('Saiu do casal').closest('header') as HTMLElement
    expect(within(cabecalho).getByText(formatarReais(resumo.saiu))).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Por categoria (competência)' })).toBeInTheDocument()
  })

  it('quem gastou mostra barra e legenda', () => {
    renderResumo()
    const quem = secao('Quem gastou')
    expect(within(quem).getByRole('img', { name: 'Divisão dos gastos do mês' })).toBeInTheDocument()
    const legenda = within(quem)
      .getAllByRole('listitem')
      .map((li) => li.textContent)
    const resumo = resumoDoMes(dadosVazios(dadosDoMes()), '2026-12', 'casal', '2026-12-19')
    expect(legenda).toEqual([
      `Lucas ${formatarReais(resumo.quemGastou[LUCAS] ?? 0)}`,
      `Yasmin ${formatarReais(resumo.quemGastou[YASMIN] ?? 0)}`,
      `junto$ ${formatarReais(resumo.quemGastou.junto ?? 0)}`,
    ])
  })

  it('juros do mês e do ano', () => {
    renderResumo()
    const juros = secao('Juros')
    expect(within(juros).getByText('R$ 100,00')).toBeInTheDocument()
    expect(within(juros).getByText('no mês')).toBeInTheDocument()
    expect(
      within(juros).getByText('R$ 100,00 em 2026. Era o que dava para economizar.'),
    ).toBeInTheDocument()
  })

  it('por categoria em ordem do maior', () => {
    renderResumo()
    const nomes = within(secao('Por categoria'))
      .getAllByRole('listitem')
      .map((li) => li.textContent)
    const resumo = resumoDoMes(dadosVazios(dadosDoMes()), '2026-12', 'casal', '2026-12-19')
    const porCategoria = Object.fromEntries(
      resumo.porCategoria.map((c) => [c.categoriaId, c.valor]),
    )
    expect(nomes).toEqual([
      `Moradia${formatarReais(porCategoria['cat-casa'] ?? 0)}`,
      `Mercado${formatarReais(porCategoria['cat-mercado'] ?? 0)}`,
      `Lazer${formatarReais(porCategoria['cat-lazer'] ?? 0)}`,
    ])
  })

  it('dívidas: Vocês devem e Devem pra vocês este mês e no total', () => {
    renderResumo({
      ...dadosDoMes(),
      pessoas: [umaPessoa({ id: 'mae', nome: 'Mãe' }), umaPessoa({ id: 'pai', nome: 'Pai' })],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'm-mae',
          pessoaId: 'mae',
          sentido: 'devem',
          valor: 20000,
          parcelas: 2,
          primeiroVencimento: '2026-12-10',
          credor: LUCAS,
        }),
        umMovimentoDivida({
          id: 'm-pai',
          pessoaId: 'pai',
          sentido: 'devemos',
          valor: 150000,
          credor: YASMIN,
        }),
      ],
    })
    const dividas = secao('Dívidas')
    const devemos = within(dividas).getByRole('link', { name: /Vocês devem/ })
    expect(devemos).toHaveAttribute('href', '/contas?aba=dividas')
    expect(devemos).toHaveTextContent('R$ 1.500,00 no total')
    expect(devemos).toHaveTextContent('R$ 0,00 este mês')

    const devem = within(dividas).getByRole('link', { name: /Devem pra vocês/ })
    expect(devem).toHaveTextContent('R$ 200,00 no total')
    expect(devem).toHaveTextContent('R$ 100,00 este mês')
    expect(within(devem).getByText('R$ 100,00 este mês')).toHaveClass('text-vencida')

    // Na visão do Lucas só fica o que devem para ele.
    fireEvent.click(screen.getByRole('button', { name: 'Lucas' }))
    const doLucas = secao('Dívidas')
    expect(within(doLucas).queryByRole('link', { name: /Vocês devem/ })).not.toBeInTheDocument()
    expect(within(doLucas).getByRole('link', { name: /Devem pra vocês/ })).toBeInTheDocument()
  })

  it('dívidas: na visão Casal, Devem pra vocês deixa de fora as dívidas entre o casal', () => {
    renderResumo({
      ...dadosDoMes(),
      pessoas: [umaPessoa({ id: 'mae', nome: 'Mãe' })],
      movimentosDivida: [
        umMovimentoDivida({ id: 'm-mae', pessoaId: 'mae', valor: 20000, credor: LUCAS }),
        umMovimentoDivida({ id: 'm-yas', pessoaId: YASMIN, valor: 30000, credor: LUCAS }),
      ],
    })
    const devem = within(secao('Dívidas')).getByRole('link', { name: /Devem pra vocês/ })
    expect(devem).toHaveTextContent('R$ 200,00 no total')

    // Na visão do Lucas a dívida da Yasmin com ele continua aparecendo.
    fireEvent.click(screen.getByRole('button', { name: 'Lucas' }))
    const doLucas = within(secao('Dívidas')).getByRole('link', { name: /Devem pra vocês/ })
    expect(doLucas).toHaveTextContent('R$ 500,00 no total')
  })

  it('planilha vazia mostra zeros e o convite para lançar a primeira conta', () => {
    renderResumo(
      {},
      <Routes>
        <Route path="/" element={<ResumoPage />} />
        <Route path="/lancar/conta" element={<p>Tela de lançar conta</p>} />
      </Routes>,
    )
    expect(screen.getByText('Saldo do mês')).toBeInTheDocument()
    expect(screen.getByText('R$ 0,00')).toBeInTheDocument()
    expect(screen.getByText('Entrou R$ 0,00')).toBeInTheDocument()
    expect(screen.getByText('Saiu R$ 0,00')).toBeInTheDocument()
    expect(screen.getByText('Nada por aqui ainda.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Lançar a primeira conta' }))
    expect(screen.getByText('Tela de lançar conta')).toBeInTheDocument()
  })

  it('trocar para janeiro do ano seguinte recalcula', () => {
    renderResumo({
      ...dadosDoMes(),
      entradas: [
        ...(dadosDoMes().entradas ?? []),
        umaEntrada({ id: 'e-jan', valor: 100000, data: '2027-01-05', dono: LUCAS }),
      ],
    })
    expect(screen.getByText('Dezembro ▾')).toBeInTheDocument()
    expect(screen.getByText('Entrou R$ 8.000,00')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(screen.getByText('Janeiro 2027 ▾')).toBeInTheDocument()
    expect(screen.getByText('Entrou R$ 1.000,00')).toBeInTheDocument()
    expect(within(secao('Cartões')).getByRole('link', { name: /Inter de Yasmin/ })).toHaveAttribute(
      'href',
      '/cartoes/cartao-y/2027-01',
    )

    // Mês sem nenhum lançamento: zeros, a tela não some.
    fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(screen.getByText('Fevereiro 2027 ▾')).toBeInTheDocument()
    expect(screen.getByText('Entrou R$ 0,00')).toBeInTheDocument()
    expect(screen.getByText('Saiu R$ 0,00')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(screen.getByText('Dezembro ▾')).toBeInTheDocument()
    expect(screen.getByText('Entrou R$ 8.000,00')).toBeInTheDocument()
  })
})
