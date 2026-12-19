import type { Agora } from '@/shared/domain/contas/editar-regra'
import type {
  Centavos,
  DadosContas,
  Data,
  Entrada,
  Mes,
  Recebimento,
} from '@/shared/domain/contas/types'
import {
  ativo,
  montarSalvar,
  novoRegistro,
  planoInserir,
  type ParaSalvar,
  type ResultadoComando,
} from './comum'

export function salvarEntrada(
  dados: DadosContas,
  entrada: ParaSalvar<Entrada>,
  agora: Agora,
): ResultadoComando<Entrada> {
  return montarSalvar(dados, 'entradas', entrada, agora)
}

export function salvarRecebimento(
  dados: DadosContas,
  recebimento: ParaSalvar<Recebimento>,
  agora: Agora,
): ResultadoComando<Recebimento> {
  return montarSalvar(dados, 'recebimentos', recebimento, agora)
}

// Marca um recebimento recorrente como recebido no mês: vira uma entrada
// ligada a ele. Cada mês só pode ser marcado uma vez.
export function receber(
  dados: DadosContas,
  recebimentoId: string,
  mes: Mes,
  valor: Centavos,
  data: Data,
  agora: Agora,
): ResultadoComando {
  const recebimento = dados.recebimentos.find((r) => r.id === recebimentoId && ativo(r))
  if (!recebimento) throw new Error(`Recebimento ${recebimentoId} não encontrado`)
  const jaRecebido = dados.entradas.some(
    (e) => ativo(e) && e.recebimentoId === recebimentoId && e.mesRecebimento === mes,
  )
  if (jaRecebido) throw new Error('Esse recebimento já foi marcado neste mês.')
  const entrada: Entrada = {
    ...novoRegistro(agora),
    descricao: recebimento.descricao,
    valor,
    data,
    dono: recebimento.dono,
    categoriaId: recebimento.categoriaId,
    ...(recebimento.empresaId && { empresaId: recebimento.empresaId }),
    recebimentoId,
    mesRecebimento: mes,
  }
  return { plano: planoInserir('entradas', entrada) }
}
