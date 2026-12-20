import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { Link, Route, Routes, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FaturaPage } from '@/app/protected/cartoes/fatura/page'
import { AvisoDesfazerProvider } from '@/shared/components/contas/aviso-desfazer'
import type { AcoesContas } from '@/shared/contexts/contas/context'
import type { DadosContas } from '@/shared/domain/contas/types'
import { renderComContas } from '@/test/helpers/render-com-contas'
import {
  umAjusteFatura,
  umaCategoria,
  umaConta,
  umaPessoa,
  umCartao,
  umPagamentoDeFatura,
} from '@/test/shared/domain/contas/dados-de-teste'

// Hoje: 01/12/2026. O cartão fecha dia 3 e vence dia 10: as compras de
// novembro estão na fatura de dezembro, ainda aberta.
const cartao = umCartao({
  id: 'cartao-1',
  apelido: 'Nubank do Lucas',
  dono: 'lucas@x.com',
  limite: 800000,
})

function dadosDaFatura(mudancas: Partial<DadosContas> = {}): Partial<DadosContas> {
  return {
    cartoes: [cartao],
    pessoas: [umaPessoa({ id: 'mae-1', nome: 'Mãe' })],
    categorias: [
      umaCategoria({ id: 'cat-mercado', nome: 'Mercado' }),
      umaCategoria({ id: 'cat-compras', nome: 'Compras' }),
      umaCategoria({ id: 'cat-outros', nome: 'Outros', fixa: 'outros' }),
    ],
    contas: [
      umaConta({
        id: 'mercado',
        descricao: 'Mercado Pão de Açúcar',
        cartaoId: 'cartao-1',
        valorTotal: 41230,
        data: '2026-11-28',
        dono: 'junto',
        categoriaId: 'cat-mercado',
      }),
      umaConta({
        id: 'notebook',
        descricao: 'Notebook',
        tipo: 'parcelada',
        cartaoId: 'cartao-1',
        valorTotal: 450000,
        parcelas: 10,
        data: '2026-11-28',
        dono: 'lucas@x.com',
        categoriaId: 'cat-compras',
      }),
      umaConta({
        id: 'presente',
        descricao: 'Presente',
        cartaoId: 'cartao-1',
        valorTotal: 21180,
        data: '2026-11-29',
        dono: 'yasmin@x.com',
        categoriaId: 'cat-compras',
      }),
      umaConta({
        id: 'estorno',
        descricao: 'Estorno loja',
        cartaoId: 'cartao-1',
        valorTotal: -5000,
        data: '2026-11-29',
        dono: 'lucas@x.com',
        categoriaId: 'sem-categoria',
      }),
      umaConta({
        id: 'geladeira-mae',
        descricao: 'Geladeira da Mãe',
        tipo: 'parcelada',
        cartaoId: 'cartao-1',
        valorTotal: 300000,
        parcelas: 10,
        data: '2026-11-30',
        dono: 'lucas@x.com',
        categoriaId: 'cat-compras',
        emprestadoPara: 'mae-1',
      }),
    ],
    // Lançado: 412,30 + 450 + 211,80 − 50 + 300 = 1.324,10; banco: 1.574,10.
    ajustesFatura: [umAjusteFatura({ cartaoId: 'cartao-1', mes: '2026-12', valorBanco: 157410 })],
    ...mudancas,
  }
}

function VoltarDoNavegador() {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate(-1)}>
      voltar do navegador
    </button>
  )
}

function renderizar(
  opcoes: { dados?: Partial<DadosContas>; acoes?: Partial<AcoesContas>; rota?: string } = {},
) {
  return renderComContas(
    <AvisoDesfazerProvider>
      <Routes>
        <Route path="/cartoes/:cartaoId/:mes" element={<FaturaPage />} />
        <Route
          path="/cartoes"
          element={
            <>
              <p>lista de cartões</p>
              <Link to="/cartoes/cartao-1/2026-12">abrir a fatura</Link>
            </>
          }
        />
        <Route path="/lancar/cartao" element={<p>editar cartão</p>} />
      </Routes>
      <VoltarDoNavegador />
    </AvisoDesfazerProvider>,
    {
      rota: opcoes.rota ?? '/cartoes/cartao-1/2026-12',
      dados: opcoes.dados ?? dadosDaFatura(),
      acoes: opcoes.acoes,
    },
  )
}

function linhaDe(nome: string): HTMLElement {
  const linha = screen.getByText(nome).closest('li')
  if (!linha) throw new Error(`Linha ${nome} não encontrada`)
  return linha
}

describe('FaturaPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 1, 12))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('mostra o cartão, o total e a situação com as datas', () => {
    renderizar()

    expect(screen.getByRole('heading', { name: 'Nubank do Lucas' })).toBeInTheDocument()
    expect(screen.getByText('Fatura de dezembro')).toBeInTheDocument()
    expect(screen.getByText('R$ 1.574,10')).toBeInTheDocument()
    expect(screen.getByText('Aberta · fecha 3/dez · vence 10/dez')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pagar fatura' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ajustar valor' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect(screen.getByText('editar cartão')).toBeInTheDocument()
  })

  it('fatura troca de mês pelas setas', () => {
    renderizar()

    fireEvent.click(screen.getByRole('button', { name: 'Próxima fatura' }))
    expect(screen.getByText('Fatura de janeiro de 2027')).toBeInTheDocument()
    expect(within(linhaDe('Notebook')).getByText('parcela 2 de 10 · Compras')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Fatura anterior' }))
    expect(screen.getByText('Fatura de dezembro')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Fatura anterior' }))
    expect(screen.getByText('Fatura de novembro')).toBeInTheDocument()
    expect(screen.getByText('Nenhuma compra nesta fatura.')).toBeInTheDocument()
  })

  it('itens com etiqueta do dono e de Emprestado para, estorno em verde, Outros (não lançado)', () => {
    renderizar()

    const mercado = linhaDe('Mercado Pão de Açúcar')
    expect(within(mercado).getByText('28/nov · Mercado')).toBeInTheDocument()
    expect(within(mercado).getByText('junto$')).toBeInTheDocument()
    expect(within(mercado).getByText('R$ 412,30')).toBeInTheDocument()

    const notebook = linhaDe('Notebook')
    expect(within(notebook).getByText('parcela 1 de 10 · Compras')).toBeInTheDocument()
    expect(within(notebook).getByText('Lucas')).toBeInTheDocument()

    expect(within(linhaDe('Presente')).getByText('Yasmin')).toBeInTheDocument()

    const geladeira = linhaDe('Geladeira da Mãe')
    expect(within(geladeira).getByText('Lucas')).toBeInTheDocument()
    expect(within(geladeira).getByText('Emprestado para Mãe')).toBeInTheDocument()

    const estorno = linhaDe('Estorno loja')
    expect(within(estorno).getByText('− R$ 50,00')).toHaveClass('text-paga')

    const outros = linhaDe('Outros (não lançado)')
    expect(within(outros).getByText('ajuste da fatura · Outros')).toBeInTheDocument()
    expect(within(outros).getByText('Lucas')).toBeInTheDocument()
    expect(within(outros).getByText('R$ 250,00')).toBeInTheDocument()
  })

  it('total por pessoa no fim', () => {
    renderizar()

    const secao = screen.getByRole('region', { name: 'Total por pessoa' })
    const linhas = within(secao).getAllByRole('listitem')
    expect(linhas.map((l) => l.textContent)).toEqual([
      'LucasR$ 650,00',
      'YasminR$ 211,80',
      'junto$R$ 412,30',
      'Emprestado para MãeR$ 300,00',
    ])
  })

  it('R$ 3.000,00 do limite estão emprestados com a lista por pessoa', () => {
    renderizar()

    const secao = screen.getByRole('region', { name: 'Limite emprestado' })
    expect(
      within(secao).getByRole('heading', { name: 'R$ 3.000,00 do limite estão emprestados' }),
    ).toBeInTheDocument()
    expect(within(secao).getByRole('listitem')).toHaveTextContent('MãeR$ 3.000,00')
  })

  it('ajustar valor menor que o lançado mostra a mensagem e não salva', async () => {
    const ajustarFatura = vi.fn().mockResolvedValue(undefined)
    renderizar({ acoes: { ajustarFatura } })

    fireEvent.click(screen.getByRole('button', { name: 'Ajustar valor' }))
    expect(screen.getByRole('heading', { name: 'Ajustar fatura de dezembro' })).toBeInTheDocument()
    expect(screen.getByText('Lançado até agora')).toBeInTheDocument()
    expect(screen.getByText('R$ 1.324,10')).toBeInTheDocument()

    const campo = screen.getByLabelText('Valor que veio no banco')
    expect(campo).toHaveValue('1.574,10')
    fireEvent.change(campo, { target: { value: '1.000,00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar ajuste' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O valor não pode ser menor que o que já foi lançado (R$ 1.324,10).',
    )
    expect(ajustarFatura).not.toHaveBeenCalled()

    fireEvent.change(campo, { target: { value: '1.400,00' } })
    expect(screen.getByText('R$ 75,90')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Juros e encargos' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar ajuste' }))

    await waitFor(() =>
      expect(ajustarFatura).toHaveBeenCalledWith('cartao-1', '2026-12', 140000, 'juros'),
    )
    expect(await screen.findByRole('button', { name: 'Ajustar valor' })).toBeInTheDocument()
  })

  it('recusa do domínio ao ajustar aparece sob o botão e dá para tentar de novo', async () => {
    const ajustarFatura = vi
      .fn()
      .mockRejectedValue(
        new Error('Essa fatura já está paga. Desmarque o pagamento da fatura primeiro.'),
      )
    renderizar({ acoes: { ajustarFatura } })

    fireEvent.click(screen.getByRole('button', { name: 'Ajustar valor' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar ajuste' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Essa fatura já está paga. Desmarque o pagamento da fatura primeiro.',
    )
    expect(screen.getByRole('button', { name: 'Salvar ajuste' })).toBeEnabled()
  })

  it('pagar fatura avisa R$ X a mais: entra como juros e recusa menor que o total', async () => {
    const pagarFatura = vi.fn().mockResolvedValue(undefined)
    renderizar({ acoes: { pagarFatura } })

    fireEvent.click(screen.getByRole('button', { name: 'Pagar fatura' }))
    expect(screen.getByText('Nubank do Lucas · vence 10/dez')).toBeInTheDocument()
    expect(screen.getByLabelText('Data do pagamento')).toHaveValue('2026-12-01')

    const campo = screen.getByLabelText('Valor pago')
    expect(campo).toHaveValue('1.574,10')
    expect(screen.queryByText(/a mais: entra como juros/)).not.toBeInTheDocument()

    fireEvent.change(campo, { target: { value: '1.606,50' } })
    expect(screen.getByText('R$ 32,40 a mais: entra como juros.')).toBeInTheDocument()

    fireEvent.change(campo, { target: { value: '1.000,00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pagamento' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O valor pago não pode ser menor que o total da fatura (R$ 1.574,10).',
    )
    expect(pagarFatura).not.toHaveBeenCalled()

    fireEvent.change(campo, { target: { value: '1.606,50' } })
    fireEvent.change(screen.getByLabelText('Data do pagamento'), {
      target: { value: '2026-12-08' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pagamento' }))
    await waitFor(() =>
      expect(pagarFatura).toHaveBeenCalledWith('cartao-1', '2026-12', 160650, '2026-12-08'),
    )
  })

  it('fatura paga não oferece Ajustar valor', async () => {
    const desmarcarPagamento = vi.fn().mockResolvedValue(undefined)
    renderizar({
      dados: dadosDaFatura({
        pagamentos: [umPagamentoDeFatura({ valor: 157410, data: '2026-12-01' })],
      }),
      acoes: { desmarcarPagamento },
      rota: '/cartoes/cartao-1/2026-12?acao=ajustar',
    })

    expect(screen.getByText('✓ paga em 1/dez')).toHaveClass('text-paga')
    expect(screen.queryByRole('button', { name: 'Ajustar valor' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pagar fatura' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salvar ajuste' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Desmarcar pagamento' }))
    const folha = screen.getByRole('dialog')
    expect(within(folha).getByText('Desmarcar pagamento')).toBeInTheDocument()
    expect(within(folha).getByText('Desmarcar o pagamento desta fatura?')).toBeInTheDocument()
    expect(within(folha).queryByRole('button', { name: 'Apagar' })).not.toBeInTheDocument()
    fireEvent.click(within(folha).getByRole('button', { name: 'Desmarcar' }))

    await waitFor(() => expect(desmarcarPagamento).toHaveBeenCalledWith('pagamento-1'))
    expect(await screen.findByText(/Pagamento desmarcado/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeInTheDocument()
  })

  it('arquivar o cartão salva com a data de hoje', async () => {
    const salvarCartao = vi.fn().mockResolvedValue(cartao)
    renderizar({ acoes: { salvarCartao } })

    fireEvent.click(screen.getByRole('button', { name: 'Arquivar cartão' }))
    await waitFor(() =>
      expect(salvarCartao).toHaveBeenCalledWith({ ...cartao, arquivadoEm: '2026-12-01' }),
    )
  })

  it('cartão que não existe mostra o aviso e volta para a lista', () => {
    renderizar({ rota: '/cartoes/nao-existe/2026-12' })

    expect(screen.getByText('Cartão não encontrado.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar para os cartões' }))
    expect(screen.getByText('lista de cartões')).toBeInTheDocument()
  })

  it('setas atravessam o ano: janeiro → dezembro → janeiro', () => {
    renderizar({ rota: '/cartoes/cartao-1/2027-01' })

    expect(screen.getByText('Fatura de janeiro de 2027')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Fatura anterior' }))
    expect(screen.getByText('Fatura de dezembro')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Próxima fatura' }))
    expect(screen.getByText('Fatura de janeiro de 2027')).toBeInTheDocument()
  })

  it('fechar Ajustar valor volta no histórico sem repetir a fatura', () => {
    renderizar({ rota: '/cartoes' })

    fireEvent.click(screen.getByRole('link', { name: 'abrir a fatura' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar valor' }))
    fireEvent.click(screen.getByRole('button', { name: 'Voltar para a fatura' }))
    expect(screen.getByRole('button', { name: 'Ajustar valor' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'voltar do navegador' }))
    expect(screen.getByText('lista de cartões')).toBeInTheDocument()
  })

  it('pagar com sucesso volta no histórico sem repetir a fatura', async () => {
    renderizar({ rota: '/cartoes' })

    fireEvent.click(screen.getByRole('link', { name: 'abrir a fatura' }))
    fireEvent.click(screen.getByRole('button', { name: 'Pagar fatura' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pagamento' }))
    expect(await screen.findByRole('button', { name: 'Ajustar valor' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'voltar do navegador' }))
    expect(screen.getByText('lista de cartões')).toBeInTheDocument()
  })

  it('fatura sem nada a pagar não oferece Pagar fatura', () => {
    renderizar({
      dados: dadosDaFatura({ contas: [], ajustesFatura: [] }),
      rota: '/cartoes/cartao-1/2026-12?acao=pagar',
    })

    expect(screen.getByText('R$ 0,00')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pagar fatura' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirmar pagamento' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ajustar valor' })).toBeInTheDocument()
  })
})
