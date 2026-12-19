import type { Agora } from '@/shared/domain/contas/editar-regra'
import {
  faturaDoMes,
  validarAjuste,
  validarPagamentoFatura,
  type FaturaDoMes,
} from '@/shared/domain/contas/faturas'
import type { AjusteFatura, Centavos, DadosContas, Data, Mes } from '@/shared/domain/contas/types'
import {
  exigirValido,
  novoPagamento,
  novoRegistro,
  planoInserir,
  type ResultadoComando,
} from './comum'

// A fatura do mês, recusando com `mensagem` se ela já está paga.
function faturaNaoPaga(
  dados: DadosContas,
  cartaoId: string,
  mes: Mes,
  hoje: Data,
  mensagem: string,
): FaturaDoMes {
  const fatura = faturaDoMes(dados, cartaoId, mes, hoje)
  if (fatura.pagamento) throw new Error(mensagem)
  return fatura
}

// Paga a fatura inteira (nunca menos que o total).
export function pagarFatura(
  dados: DadosContas,
  cartaoId: string,
  mes: Mes,
  valor: Centavos,
  data: Data,
  agora: Agora,
): ResultadoComando {
  const fatura = faturaNaoPaga(dados, cartaoId, mes, agora.hoje, 'Essa fatura já está paga.')
  exigirValido(validarPagamentoFatura(fatura.total, valor))
  const alvo = { tipo: 'fatura', cartaoId, mes } as const
  return { plano: planoInserir('pagamentos', novoPagamento(agora, alvo, valor, data)) }
}

// Ajusta a fatura ao valor do banco (nunca abaixo do que já foi lançado).
// Com a fatura paga, o ajuste mudaria o total e o valor pago poderia ficar
// menor que ele.
export function ajustarFatura(
  dados: DadosContas,
  cartaoId: string,
  mes: Mes,
  valorBanco: Centavos,
  tipo: AjusteFatura['tipo'],
  agora: Agora,
): ResultadoComando {
  const fatura = faturaNaoPaga(
    dados,
    cartaoId,
    mes,
    agora.hoje,
    'Essa fatura já está paga. Desmarque o pagamento da fatura primeiro.',
  )
  exigirValido(validarAjuste(fatura.somaLancada, valorBanco))
  const ajuste: AjusteFatura = { ...novoRegistro(agora), cartaoId, mes, valorBanco, tipo }
  return { plano: planoInserir('ajustesFatura', ajuste) }
}
