import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EmpresaPage } from '@/app/protected/ajustes/empresa/page'
import { ocorrenciasDoMes, PREFIXO_DAS } from '@/shared/domain/contas/ocorrencias'
import type { DadosContas, Pagamento } from '@/shared/domain/contas/types'
import { renderComContas } from '@/test/helpers/render-com-contas'
import {
  dadosVazios,
  umaEmpresa,
  umaEntrada,
  umPagamento,
} from '@/test/shared/domain/contas/dados-de-teste'

vi.mock('@/shared/utils/hoje-local', () => ({
  hojeLocal: () => '2026-12-19',
}))

// `NovaEmpresa` (aberta ao editar/cadastrar) usa `useSpreadsheet` e o
// `driveService` só para a lista "Dona/dono" — sem planilha ativa nos
// testes, fica só com quem está na sessão, sem precisar mockar nada além
// disso.
vi.mock('@/shared/hooks/use-spreadsheet', () => ({
  useSpreadsheet: () => ({ active: null }),
}))

vi.mock('@/shared/service/drive/service', () => ({
  driveService: { listPeople: vi.fn().mockResolvedValue([]) },
}))

// Monta um pagamento que acerta a ocorrência do DAS no mês indicado, usando
// o próprio motor de ocorrências (mesmo helper do teste do domínio).
function pagamentoDoDas(dados: DadosContas, mes: string, valor: number): Pagamento {
  const parcela = ocorrenciasDoMes(dados, mes).find((p) => p.contaId.startsWith(PREFIXO_DAS))
  if (!parcela) throw new Error(`sem DAS em ${mes}`)
  return umPagamento({
    alvo: { tipo: 'parcela', contaId: parcela.contaId, indice: parcela.indice },
    valor,
    data: `${mes}-25`,
  })
}

function montarDados(): DadosContas {
  const empresa = umaEmpresa({
    id: 'emp-1',
    nome: 'Lucas Dev',
    dasValor: 8000,
    dasDia: 20,
    dasDesde: '2026-01',
    limiteAnual: 100000,
  })
  const base = dadosVazios({
    empresas: [empresa],
    config: { saldoInicial: 0, dataInicio: '2026-01-01' },
    entradas: [
      umaEntrada({ id: 'e1', empresaId: 'emp-1', valor: 30000, data: '2026-01-05' }),
      umaEntrada({ id: 'e2', empresaId: 'emp-1', valor: 30000, data: '2026-12-10' }),
    ],
  })
  const pagamentos = [pagamentoDoDas(base, '2026-01', 8000), pagamentoDoDas(base, '2026-03', 8320)]
  return { ...base, pagamentos }
}

describe('EmpresaPage', () => {
  it('sem empresa mostra Cadastrar empresa', () => {
    renderComContas(<EmpresaPage />)

    expect(screen.getByText('Você ainda não cadastrou uma empresa.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cadastrar empresa' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar empresa' }))

    expect(screen.getByRole('heading', { name: 'Nova empresa' })).toBeInTheDocument()
  })

  it('seletor de ano, notas no ano grande e % do limite com barra', () => {
    renderComContas(<EmpresaPage />, { dados: montarDados() })

    expect(screen.getByRole('heading', { name: 'Lucas Dev' })).toBeInTheDocument()
    expect(screen.getByText('2026 ▾')).toBeInTheDocument()
    expect(screen.getByText('Notas emitidas no ano')).toBeInTheDocument()
    expect(screen.getByText('R$ 600,00')).toBeInTheDocument()
    expect(screen.getByText('60% do limite anual de R$ 1.000,00')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '60')

    fireEvent.click(screen.getByRole('button', { name: 'Ano anterior' }))
    expect(screen.getByText('2025 ▾')).toBeInTheDocument()
  })

  it('barras por mês com o mês atual destacado e a média', () => {
    const { container } = renderComContas(<EmpresaPage />, { dados: montarDados() })

    expect(
      screen.getByText('Média de R$ 50,00 por mês. Toque num mês para ver as notas.'),
    ).toBeInTheDocument()

    const barraDezembro = container.querySelector('[data-testid="barra-notas-2026-12"]')
    const barraJaneiro = container.querySelector('[data-testid="barra-notas-2026-01"]')
    expect(barraDezembro?.className).toContain('bg-onda-2')
    expect(barraJaneiro?.className).toContain('bg-forte')
    expect(barraJaneiro?.className).not.toContain('bg-onda-2')
  })

  it('grade de 12 meses do DAS: pago, pago com juros, em aberto', () => {
    renderComContas(<EmpresaPage />, { dados: montarDados() })

    expect(screen.getByRole('button', { name: 'DAS de jan: pago' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'DAS de mar: pago-com-juros' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'DAS de dez: aberto' })).toBeInTheDocument()

    expect(screen.getByText('Pago no ano')).toBeInTheDocument()
    expect(screen.getByText('R$ 160,00')).toBeInTheDocument()
    expect(screen.getByText('Juros de imposto')).toBeInTheDocument()
    expect(screen.getByText('R$ 3,20')).toBeInTheDocument()
  })

  it('pagar DAS pelo quadradinho (mês em aberto) chama pagarParcela', async () => {
    const pagarParcela = vi.fn().mockResolvedValue(undefined)
    const dados = montarDados()
    renderComContas(<EmpresaPage />, { dados, acoes: { pagarParcela } })

    fireEvent.click(screen.getByRole('button', { name: 'DAS de dez: aberto' }))

    const parcelaDezembro = ocorrenciasDoMes(dadosVazios(dados), '2026-12').find(
      (p) => p.contaId === 'das:emp-1',
    )
    await waitFor(() =>
      expect(pagarParcela).toHaveBeenCalledWith(
        parcelaDezembro,
        parcelaDezembro?.valor,
        '2026-12-19',
      ),
    )
  })

  it('um mês já pago não é clicável', () => {
    renderComContas(<EmpresaPage />, { dados: montarDados() })

    expect(screen.getByRole('button', { name: 'DAS de jan: pago' })).toBeDisabled()
  })

  it('DASN 2026 a entregar a partir de jan e Marcar entregue', async () => {
    const marcarDasn = vi.fn().mockResolvedValue(undefined)
    renderComContas(<EmpresaPage />, { dados: montarDados(), acoes: { marcarDasn } })

    expect(screen.getByText('2026')).toBeInTheDocument()
    expect(screen.getByText('entregar a partir de jan/2027')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Marcar entregue' }))

    await waitFor(() => expect(marcarDasn).toHaveBeenCalledWith('emp-1', 2026, '2026-12-19'))
  })

  it('DASN já entregue mostra a tag "entregue"', () => {
    const dados = montarDados()
    dados.entregasDasn = [
      {
        id: 'd1',
        criadoEm: '2026-12-01',
        criadoPor: 'lucas@x.com',
        empresaId: 'emp-1',
        ano: 2026,
        entregueEm: '2026-12-01',
      },
    ]
    renderComContas(<EmpresaPage />, { dados })

    expect(screen.getByText('entregue')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Marcar entregue' })).not.toBeInTheDocument()
  })

  it('Editar empresa abre o formulário preenchido', () => {
    renderComContas(<EmpresaPage />, { dados: montarDados() })

    fireEvent.click(screen.getByRole('button', { name: 'Editar empresa' }))

    expect(screen.getByRole('heading', { name: 'Editar empresa' })).toBeInTheDocument()
    expect(screen.getByDisplayValue('Lucas Dev')).toBeInTheDocument()
  })
})
