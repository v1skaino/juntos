import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AbaterPage } from '@/app/protected/dividas/abater'
import { DividaPage } from '@/app/protected/dividas/page'
import type { AcoesContas } from '@/shared/contexts/contas/context'
import type { DadosContas } from '@/shared/domain/contas/types'
import { useCena } from '@/shared/hooks/use-cena'
import { renderComContas } from '@/test/helpers/render-com-contas'
import { CHAVE_MAE, CHAVE_PAI, HOJE, dadosDasDividas } from './dados'

vi.mock('@/shared/hooks/use-cena', () => ({ useCena: vi.fn() }))

function Local() {
  const { pathname, search } = useLocation()
  return <div data-testid="local">{pathname + search}</div>
}

function renderDivida(
  rota: string,
  acoes: Partial<AcoesContas> = {},
  dados: Partial<DadosContas> = dadosDasDividas(),
) {
  return renderComContas(
    <Routes>
      <Route path="/dividas/:chave" element={<DividaPage />} />
      <Route path="/dividas/:chave/abater" element={<AbaterPage />} />
      <Route path="*" element={<Local />} />
    </Routes>,
    { dados, acoes, rota },
  )
}

function digitar(rotulo: string, texto: string) {
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: texto } })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(HOJE)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Dívida por dentro (vocês devem)', () => {
  it('mostra falta pagar, de quanto, barra, botões e o histórico', () => {
    renderDivida(`/dividas/${CHAVE_PAI}`)
    expect(useCena).toHaveBeenCalledWith('topo')
    expect(screen.getByRole('heading', { name: 'Dívida com Pai' })).toBeInTheDocument()
    expect(screen.getByText('Falta pagar')).toBeInTheDocument()
    expect(screen.getByText('R$ 14.700,00')).toBeInTheDocument()
    expect(screen.getByText('de R$ 15.000,00 · 2% pago')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2')
    expect(screen.getByRole('link', { name: 'Abater' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Aumentar dívida' })).toBeInTheDocument()

    const historico = within(screen.getByRole('heading', { name: 'Histórico' }).parentElement!)
    const linhas = historico.getAllByRole('listitem').map((li) => li.textContent)
    expect(linhas).toEqual([
      'Abatimento02/12/2026− R$ 200,00',
      'Abatimento05/10/2026− R$ 100,00',
      'Dívida criada15/09/2026 · Entrada do carroR$ 15.000,00',
    ])
    expect(screen.getByText('Sem data de vencimento: nunca fica atrasada.')).toBeInTheDocument()
  })

  it('Abater mostra depois disso, falta X; conta como gasto de {mês}', async () => {
    const devolucao = vi.fn().mockResolvedValue(undefined)
    renderDivida(`/dividas/${CHAVE_PAI}`, { devolucao })
    fireEvent.click(screen.getByRole('link', { name: 'Abater' }))

    expect(screen.getByRole('heading', { name: 'Abater dívida com Pai' })).toBeInTheDocument()
    expect(screen.getByText('Data · Hoje, 05/12')).toBeInTheDocument()
    digitar('Quanto você pagou', '300')
    expect(
      screen.getByText(
        (_, el) =>
          el?.tagName === 'P' &&
          el.textContent ===
            'Depois disso, falta R$ 14.400,00. Os R$ 300,00 contam como gasto de dezembro.',
      ),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Abater' }))
    await waitFor(() =>
      expect(devolucao).toHaveBeenCalledWith('p-pai', 30000, '2026-12-05', undefined, {
        sentido: 'devemos',
        credor: 'lucas@x.com',
      }),
    )
    expect(await screen.findByRole('heading', { name: 'Dívida com Pai' })).toBeInTheDocument()
  })

  it('Abater com data antes do início das contas não diz de que mês é o gasto', () => {
    renderDivida(`/dividas/${CHAVE_PAI}/abater`)
    digitar('Quanto você pagou', '300')
    fireEvent.change(screen.getByLabelText(/^Data/), { target: { value: '2026-11-20' } })
    expect(
      screen.getByText(
        (_, el) => el?.tagName === 'P' && el.textContent === 'Depois disso, falta R$ 14.400,00.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(/contam como gasto/)).not.toBeInTheDocument()
  })

  it('Aumentar dívida soma', async () => {
    const salvarMovimentoDivida = vi.fn().mockResolvedValue(undefined)
    renderDivida(`/dividas/${CHAVE_PAI}`, { salvarMovimentoDivida })
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar dívida' }))
    const folha = within(screen.getByRole('dialog'))
    fireEvent.change(folha.getByLabelText('Quanto pegou a mais'), { target: { value: '500' } })
    fireEvent.change(folha.getByLabelText('Para quê'), { target: { value: 'Conserto' } })
    fireEvent.click(folha.getByRole('button', { name: 'Somar à dívida' }))

    await waitFor(() =>
      expect(salvarMovimentoDivida).toHaveBeenCalledWith({
        pessoaId: 'p-pai',
        sentido: 'devemos',
        credor: 'lucas@x.com',
        tipo: 'emprestimo',
        valor: 50000,
        data: '2026-12-05',
        descricao: 'Conserto',
      }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('erro ao aumentar aparece sob o botão e a folha continua aberta', async () => {
    const salvarMovimentoDivida = vi
      .fn()
      .mockRejectedValue(new Error('O valor precisa ser maior que zero.'))
    renderDivida(`/dividas/${CHAVE_PAI}`, { salvarMovimentoDivida })
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar dívida' }))
    const folha = within(screen.getByRole('dialog'))
    fireEvent.change(folha.getByLabelText('Quanto pegou a mais'), { target: { value: '5' } })
    fireEvent.click(folha.getByRole('button', { name: 'Somar à dívida' }))
    expect(await folha.findByRole('alert')).toHaveTextContent('O valor precisa ser maior que zero.')
    expect(folha.getByRole('button', { name: 'Somar à dívida' })).toBeEnabled()
  })

  it('chave que não existe mostra Dívida não encontrada', () => {
    renderDivida(`/dividas/${encodeURIComponent('ninguem:devemos:lucas@x.com')}`)
    expect(screen.getByText('Dívida não encontrada.')).toBeInTheDocument()
  })
})

describe('Pessoa que deve (devem pra vocês)', () => {
  it('mostra total, o que vence este mês, compras emprestadas e devoluções', () => {
    const dados = dadosDasDividas()
    dados.movimentosDivida = [
      ...(dados.movimentosDivida ?? []),
      {
        id: 'mae-devolveu',
        criadoEm: '2026-11-12',
        criadoPor: 'yasmin@x.com',
        pessoaId: 'p-mae',
        sentido: 'devem',
        tipo: 'abatimento',
        valor: 3000,
        data: '2026-11-12',
        descricao: 'Devolução',
        credor: 'yasmin@x.com',
        alocacao: { semData: 3000, comData: [] },
      },
    ]
    renderDivida(`/dividas/${CHAVE_MAE}`, {}, dados)
    expect(screen.getByRole('heading', { name: 'Mãe da Yasmin' })).toBeInTheDocument()
    expect(screen.getByText('Deve pra Yasmin')).toBeInTheDocument()
    expect(screen.getByText('R$ 3.200,00')).toBeInTheDocument()
    expect(screen.getByText('R$ 300,00 vencem este mês (fatura de 10/dez)')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Recebi de volta' })).toBeInTheDocument()

    const compras = within(
      screen.getByRole('heading', { name: 'Compras emprestadas' }).parentElement!,
    )
    expect(compras.getByText('Geladeira')).toBeInTheDocument()
    expect(compras.getByText('Inter · parcela 1 de 10')).toBeInTheDocument()
    expect(compras.getByText('R$ 300,00/mês')).toBeInTheDocument()

    const emprestimos = within(screen.getByRole('heading', { name: 'Empréstimos' }).parentElement!)
    expect(emprestimos.getByText('Farmácia')).toBeInTheDocument()

    const devolucoes = within(screen.getByRole('heading', { name: 'Devoluções' }).parentElement!)
    expect(devolucoes.getByText('Recebido')).toBeInTheDocument()
    expect(devolucoes.getByText('12/11/2026')).toBeInTheDocument()
    expect(devolucoes.getByText('R$ 30,00')).toBeInTheDocument()
  })

  it('Recebi de volta divide entre com data e sem data e deixa escolher', async () => {
    const devolucao = vi.fn().mockResolvedValue(undefined)
    renderDivida(`/dividas/${CHAVE_MAE}`, { devolucao })
    fireEvent.click(screen.getByRole('link', { name: 'Recebi de volta' }))

    expect(
      screen.getByRole('heading', { name: 'Recebi de volta de Mãe da Yasmin' }),
    ).toBeInTheDocument()
    digitar('Quanto você recebeu', '400')
    // Padrão do domínio: primeiro a parcela do mês, depois as futuras e só
    // então o sem data.
    expect(screen.getByText('Geladeira · parcela 1 de 10 (10/dez)')).toBeInTheDocument()
    expect(screen.getByText('R$ 300,00')).toBeInTheDocument()
    expect(screen.getByText('Geladeira · parcela 2 de 10 (10/jan)')).toBeInTheDocument()
    expect(screen.getByText('R$ 100,00')).toBeInTheDocument()
    expect(
      screen.getByText(
        (_, el) =>
          el?.tagName === 'P' &&
          el.textContent ===
            'Depois disso, falta R$ 2.830,00. Os R$ 400,00 voltam para o saldo de dezembro.',
      ),
    ).toBeInTheDocument()

    // Escolhe tudo no sem data (cabe: falta 230).
    fireEvent.click(screen.getByRole('button', { name: 'Escolher onde abater' }))
    expect(screen.getByLabelText('Geladeira · parcela 1 de 10 (10/dez)')).toHaveValue('300,00')
    expect(screen.getByLabelText('Geladeira · parcela 2 de 10 (10/jan)')).toHaveValue('100,00')
    expect(screen.getByLabelText('Sem data')).toHaveValue('0,00')
    digitar('Geladeira · parcela 1 de 10 (10/dez)', '170')
    digitar('Geladeira · parcela 2 de 10 (10/jan)', '')
    digitar('Sem data', '230')

    fireEvent.click(screen.getByRole('button', { name: 'Recebi de volta' }))
    await waitFor(() =>
      expect(devolucao).toHaveBeenCalledWith(
        'p-mae',
        40000,
        '2026-12-05',
        { semData: 23000, comData: [{ contaId: 'geladeira', indice: 1, valor: 17000 }] },
        { sentido: 'devem', credor: 'yasmin@x.com' },
      ),
    )
  })

  it('divisão escolhida que não fecha mostra a mensagem do domínio', async () => {
    const devolucao = vi.fn().mockResolvedValue(undefined)
    renderDivida(`/dividas/${CHAVE_MAE}/abater`, { devolucao })
    digitar('Quanto você recebeu', '400')
    fireEvent.click(screen.getByRole('button', { name: 'Escolher onde abater' }))
    digitar('Sem data', '50')
    fireEvent.click(screen.getByRole('button', { name: 'Recebi de volta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A divisão não fecha com o valor da devolução.',
    )
    expect(devolucao).not.toHaveBeenCalled()
  })

  it('devolução maior que o que falta mostra a mensagem do domínio', async () => {
    const devolucao = vi.fn().mockResolvedValue(undefined)
    renderDivida(`/dividas/${CHAVE_MAE}/abater`, { devolucao })
    digitar('Quanto você recebeu', '5000')
    fireEvent.click(screen.getByRole('button', { name: 'Recebi de volta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O valor é maior que o que falta (R$ 3.230,00).',
    )
    expect(devolucao).not.toHaveBeenCalled()
    // Dá para corrigir e tentar de novo.
    digitar('Quanto você recebeu', '100')
    fireEvent.click(screen.getByRole('button', { name: 'Recebi de volta' }))
    await waitFor(() => expect(devolucao).toHaveBeenCalled())
  })

  it('recusa da ação aparece sob o botão', async () => {
    const devolucao = vi
      .fn()
      .mockRejectedValue(new Error('Escolha a qual dívida essa devolução se refere.'))
    renderDivida(`/dividas/${CHAVE_MAE}/abater`, { devolucao })
    digitar('Quanto você recebeu', '100')
    fireEvent.click(screen.getByRole('button', { name: 'Recebi de volta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Escolha a qual dívida essa devolução se refere.',
    )
    expect(screen.getByRole('button', { name: 'Recebi de volta' })).toBeEnabled()
  })
})
