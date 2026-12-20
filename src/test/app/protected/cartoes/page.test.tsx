import { fireEvent, screen, within } from '@testing-library/react'
import { Route, Routes, useParams } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CartoesPage } from '@/app/protected/cartoes/page'
import { renderComContas } from '@/test/helpers/render-com-contas'
import { umaConta, umCartao } from '@/test/shared/domain/contas/dados-de-teste'

// Hoje: 01/12/2026. Os cartões fecham dia 3: compras de novembro caem na
// fatura de dezembro, ainda aberta.
const nubank = umCartao({
  id: 'nubank',
  apelido: 'Nubank do Lucas',
  cor: '#8A3FFC',
  final4: '4821',
  dono: 'lucas@x.com',
  limite: 800000,
})
const inter = umCartao({
  id: 'inter',
  apelido: 'Inter da Yasmin',
  cor: '#F28C28',
  dono: 'yasmin@x.com',
  limite: 500000,
})
const compras = [
  umaConta({ id: 'c1', cartaoId: 'nubank', valorTotal: 248000, data: '2026-11-20' }),
  umaConta({ id: 'c2', cartaoId: 'inter', valorTotal: 123100, data: '2026-11-25' }),
]

function FaturaAberta() {
  const { cartaoId, mes } = useParams()
  return <p>{`fatura ${cartaoId} ${mes}`}</p>
}

function renderizar(dados: Parameters<typeof renderComContas>[1] = {}) {
  return renderComContas(
    <Routes>
      <Route path="/cartoes" element={<CartoesPage />} />
      <Route path="/cartoes/:cartaoId/:mes" element={<FaturaAberta />} />
      <Route path="/lancar/cartao" element={<p>tela do novo cartão</p>} />
    </Routes>,
    { rota: '/cartoes', ...dados },
  )
}

describe('CartoesPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 1, 12))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('lista mostra total das faturas do mês e limite livre somado', () => {
    renderizar({ dados: { cartoes: [nubank, inter], contas: compras } })

    expect(screen.getByText('Faturas de dezembro')).toBeInTheDocument()
    expect(screen.getByText('R$ 3.711,00')).toBeInTheDocument()
    expect(screen.getByText('R$ 9.289,00 de limite livre no total')).toBeInTheDocument()
  })

  it('cada cartão com chip de cor, apelido, dono, final, situação, valor e barra de limite', () => {
    renderizar({ dados: { cartoes: [nubank, inter], contas: compras } })

    const linha = screen.getByRole('button', { name: /Nubank do Lucas/ })
    expect(within(linha).getByTestId('chip-do-cartao')).toHaveStyle({ background: '#8A3FFC' })
    expect(within(linha).getByText('Lucas · final 4821')).toBeInTheDocument()
    expect(within(linha).getByText('aberta, fecha dia 3')).toBeInTheDocument()
    expect(within(linha).getByText('R$ 2.480,00')).toBeInTheDocument()
    expect(within(linha).getByText('R$ 5.520,00 livres de R$ 8.000,00')).toBeInTheDocument()
    expect(within(linha).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '31')

    const outra = screen.getByRole('button', { name: /Inter da Yasmin/ })
    expect(within(outra).getByText('Yasmin')).toBeInTheDocument()

    fireEvent.click(linha)
    expect(screen.getByText('fatura nubank 2026-12')).toBeInTheDocument()
  })

  it('arquivados embaixo e + Novo cartão leva a /lancar/cartao', () => {
    renderizar({
      dados: {
        cartoes: [
          nubank,
          umCartao({ id: 'santander', apelido: 'Santander antigo', arquivadoEm: '2026-10-01' }),
        ],
      },
    })

    expect(screen.getByRole('heading', { name: 'Arquivados' })).toBeInTheDocument()
    expect(screen.getByText('Santander antigo (sem compras novas)')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Santander antigo$/ })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '+ Novo cartão' }))
    expect(screen.getByText('tela do novo cartão')).toBeInTheDocument()
  })

  it('sem cartões mostra o convite', () => {
    renderizar()

    expect(screen.getByText('Nenhum cartão cadastrado ainda.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar o primeiro cartão' }))
    expect(screen.getByText('tela do novo cartão')).toBeInTheDocument()
  })

  describe('em 19/12, cartão que fecha dia 3 e vence dia 10', () => {
    beforeEach(() => {
      vi.setSystemTime(new Date(2026, 11, 19, 12))
    })

    it('sem nada vencido mostra a fatura de janeiro, aberta', () => {
      renderizar({
        dados: {
          cartoes: [nubank],
          contas: [
            umaConta({ id: 'jan', cartaoId: 'nubank', valorTotal: 30000, data: '2026-12-15' }),
          ],
        },
      })

      expect(screen.getByText('Faturas de dezembro')).toBeInTheDocument()
      const linha = screen.getByRole('button', { name: /Nubank do Lucas/ })
      expect(within(linha).getByText('aberta, fecha dia 3')).toBeInTheDocument()
      expect(within(linha).getByText('R$ 300,00')).toBeInTheDocument()

      fireEvent.click(linha)
      expect(screen.getByText('fatura nubank 2027-01')).toBeInTheDocument()
    })

    it('dezembro sem pagar e com valor aparece vencida e soma no topo', () => {
      renderizar({
        dados: {
          cartoes: [nubank],
          contas: [
            umaConta({ id: 'dez', cartaoId: 'nubank', valorTotal: 248000, data: '2026-12-01' }),
            umaConta({ id: 'jan', cartaoId: 'nubank', valorTotal: 30000, data: '2026-12-15' }),
          ],
        },
      })

      const linha = screen.getByRole('button', { name: /Nubank do Lucas/ })
      expect(within(linha).getByText('vencida')).toHaveClass('text-vencida')
      expect(within(linha).getByText('R$ 2.480,00')).toBeInTheDocument()
      expect(screen.getAllByText('R$ 2.480,00')).toHaveLength(2)

      fireEvent.click(linha)
      expect(screen.getByText('fatura nubank 2026-12')).toBeInTheDocument()
    })

    it('dezembro vazia nunca aparece como vencida de R$ 0,00', () => {
      renderizar({ dados: { cartoes: [nubank] } })

      const linha = screen.getByRole('button', { name: /Nubank do Lucas/ })
      expect(within(linha).queryByText('vencida')).not.toBeInTheDocument()
      expect(within(linha).getByText('aberta, fecha dia 3')).toBeInTheDocument()
    })
  })
})
