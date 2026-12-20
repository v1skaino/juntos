import { fireEvent, screen, within } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ContasPage } from '@/app/protected/contas/page'
import { AvisoDesfazerProvider } from '@/shared/components/contas/aviso-desfazer'
import type { DadosContas } from '@/shared/domain/contas/types'
import { renderComContas } from '@/test/helpers/render-com-contas'
import { umMovimentoDivida } from '@/test/shared/domain/contas/dados-de-teste'
import { CHAVE_MAE, CHAVE_PAI, HOJE, dadosDasDividas, mae } from '../../dividas/dados'

vi.mock('@/shared/hooks/use-cena', () => ({ useCena: vi.fn() }))

function Local() {
  const { pathname, search } = useLocation()
  return <div data-testid="local">{pathname + search}</div>
}

function renderAba(dados: Partial<DadosContas>) {
  return renderComContas(
    <AvisoDesfazerProvider>
      <Routes>
        <Route path="/contas" element={<ContasPage />} />
        <Route path="*" element={<Local />} />
      </Routes>
    </AvisoDesfazerProvider>,
    { dados, rota: '/contas?aba=dividas' },
  )
}

function linkDe(href: string): HTMLElement {
  const link = screen
    .getAllByRole('link')
    .find((l) => l.getAttribute('href') === `/dividas/${href}`)
  if (!link) throw new Error(`sem link para ${href}`)
  return link
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(HOJE)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('AbaDividas', () => {
  it('topo mostra Vocês devem e Devem pra vocês', () => {
    renderAba(dadosDasDividas())
    expect(screen.getByRole('button', { name: 'Dívidas' })).toHaveAttribute('aria-pressed', 'true')
    // Só com gente de fora: Pai 14.700 / Mãe da Yasmin 3.000 + 230.
    expect(screen.getByText('R$ 14.700,00')).toBeInTheDocument()
    expect(screen.getByText('Devem pra vocês R$ 3.230,00')).toBeInTheDocument()
  })

  it('Vocês devem: falta X de Y com barra e último abatimento', () => {
    renderAba(dadosDasDividas())
    const linha = within(linkDe(CHAVE_PAI))
    expect(linha.getByText('Pai')).toBeInTheDocument()
    expect(linha.getByText('falta R$ 14.700,00')).toBeInTheDocument()
    expect(linha.getByText('Lucas · último abatimento 2/dez')).toBeInTheDocument()
    expect(linha.getByText('de R$ 15.000,00')).toBeInTheDocument()
    expect(linha.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2')
  })

  it('Devem pra vocês: total, R$ X este mês e para quem deve', () => {
    renderAba(dadosDasDividas())
    const linha = within(linkDe(CHAVE_MAE))
    expect(linha.getByText('Mãe da Yasmin')).toBeInTheDocument()
    expect(linha.getByText('R$ 3.230,00')).toBeInTheDocument()
    expect(linha.getByText('deve pra Yasmin')).toBeInTheDocument()
    expect(linha.getByText('R$ 300,00 este mês')).toBeInTheDocument()
  })

  it('dívidas entre o casal ficam em Devem pra vocês (fora do topo) e as quitadas no fim', () => {
    renderAba(dadosDasDividas())
    const titulos = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(titulos).toEqual(['Vocês devem', 'Devem pra vocês', 'Quitadas'])

    const casal = within(linkDe(encodeURIComponent('lucas@x.com:devem:yasmin@x.com')))
    expect(casal.getByText('Lucas')).toBeInTheDocument()
    expect(casal.getByText('deve pra Yasmin')).toBeInTheDocument()
    expect(casal.getByText('R$ 120,00')).toBeInTheDocument()
    // O topo continua só com gente de fora.
    expect(screen.getByText('Devem pra vocês R$ 3.230,00')).toBeInTheDocument()

    expect(screen.getByText('Caixa · quitada em ago/2026')).toBeInTheDocument()
  })

  it('linha fica em vinho com atraso de outro mês, mesmo sem nada este mês', () => {
    renderAba({
      config: { saldoInicial: 0, dataInicio: '2026-11-01' },
      pessoas: [mae],
      movimentosDivida: [
        umMovimentoDivida({
          id: 'mae-nov',
          pessoaId: 'p-mae',
          sentido: 'devem',
          valor: 10000,
          data: '2026-10-20',
          credor: 'yasmin@x.com',
          parcelas: 1,
          primeiroVencimento: '2026-11-10',
        }),
      ],
    })
    const linha = within(linkDe(CHAVE_MAE))
    expect(linha.queryByText(/este mês/)).not.toBeInTheDocument()
    expect(linha.getByText('R$ 100,00 atrasado')).toHaveClass('text-vencida')
  })

  it('tocar numa dívida abre a dívida por dentro', () => {
    renderAba(dadosDasDividas())
    fireEvent.click(linkDe(CHAVE_PAI))
    expect(screen.getByTestId('local')).toHaveTextContent(`/dividas/${CHAVE_PAI}`)
  })

  it('sem dívidas mostra o convite', () => {
    renderAba({})
    expect(screen.getByText('Nenhuma dívida em aberto.')).toBeInTheDocument()
    expect(screen.getByText('R$ 0,00')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Lançar uma dívida' }))
    expect(screen.getByTestId('local')).toHaveTextContent('/lancar/divida')
  })
})
