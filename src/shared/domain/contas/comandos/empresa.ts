import type { Agora } from '@/shared/domain/contas/editar-regra'
import type { DadosContas, Data, Empresa, EntregaDasn } from '@/shared/domain/contas/types'
import {
  ativo,
  montarSalvar,
  novoRegistro,
  PLANO_VAZIO,
  planoInserir,
  type ParaSalvar,
  type ResultadoComando,
} from './comum'

export function salvarEmpresa(
  dados: DadosContas,
  empresa: ParaSalvar<Empresa>,
  agora: Agora,
): ResultadoComando<Empresa> {
  return montarSalvar(dados, 'empresas', empresa, agora)
}

// Marca a DASN do ano como entregue; já entregue = nada a gravar.
export function marcarDasn(
  dados: DadosContas,
  empresaId: string,
  ano: number,
  data: Data,
  agora: Agora,
): ResultadoComando {
  const jaEntregue = dados.entregasDasn.some(
    (e) => ativo(e) && e.empresaId === empresaId && e.ano === ano,
  )
  if (jaEntregue) return { plano: PLANO_VAZIO }
  const entrega: EntregaDasn = { ...novoRegistro(agora), empresaId, ano, entregueEm: data }
  return { plano: planoInserir('entregasDasn', entrega) }
}
