// Edição de regras de conta com escopo "só esta" / "esta e as próximas" /
// "todas". Devolve o plano de escrita (o que inserir e o que atualizar na
// planilha), sem fazer I/O. Pagamentos nunca mudam. Ver "Exclusão e edição"
// em docs/superpowers/specs/2026-12-11-contas-design.md.
//
// Significado de `mudancas`:
// - `apagadoEm` presente = apagar (só esta → exceção `removida`; esta e as
//   próximas → só encerra a regra; todas → marca a regra como apagada).
// - Só esta: `valorTotal` é o valor daquela parcela; `data` é o novo
//   vencimento (sem cartão) ou uma data de compra cuja fatura passa a ser a
//   da parcela (com cartão). Outros campos não valem para uma parcela só.
// - Esta e as próximas: `valorTotal` é o total da série inteira (como no
//   cadastro), redividido e cortado a partir da parcela; `data` é a nova
//   data da parcela editada.

import { somarMeses } from '@/shared/domain/contas/datas'
import { dividirEmParcelas } from '@/shared/domain/contas/dinheiro'
import { datasDaFatura, faturaDaCompra } from '@/shared/domain/contas/fatura-calendario'
import {
  cartaoDaConta,
  contasComDas,
  PREFIXO_DAS,
  posicaoDaParcela,
  valoresDaConta,
} from '@/shared/domain/contas/ocorrencias'
import type {
  Centavos,
  Conta,
  DadosContas,
  Data,
  ExcecaoParcela,
  Registro,
} from '@/shared/domain/contas/types'

export type EscopoEdicao = 'este' | 'proximos' | 'todos'

export type Agora = { id: () => string; hoje: Data; quem: string }

export type PlanoDeEscrita = {
  inserir: Partial<DadosContas>
  atualizar: { aba: keyof DadosContas; id: string; campos: object }[]
}

// Campos de registro que nunca vêm da edição.
function semCamposDeRegistro(mudancas: Partial<Conta>): Partial<Conta> {
  const campos: Partial<Conta> = { ...mudancas }
  delete campos.id
  delete campos.criadoEm
  delete campos.criadoPor
  delete campos.origemId
  return campos
}

function diaAnterior(d: Data): Data {
  const [ano, mes, dia] = d.split('-').map(Number)
  return new Date(Date.UTC(ano, mes - 1, dia - 1)).toISOString().slice(0, 10)
}

function novoRegistro(agora: Agora): Registro {
  return { id: agora.id(), criadoEm: agora.hoje, criadoPor: agora.quem }
}

function editarSoEsta(
  dados: DadosContas,
  conta: Conta,
  indice: number,
  mudancas: Partial<Conta>,
  agora: Agora,
): PlanoDeEscrita {
  const cartao = cartaoDaConta(conta, dados)
  const campos: Partial<ExcecaoParcela> = {}
  if (mudancas.apagadoEm) campos.removida = true
  if (mudancas.valorTotal !== undefined) campos.valor = mudancas.valorTotal
  if (mudancas.data !== undefined) {
    if (cartao) campos.mesFatura = faturaDaCompra(mudancas.data, cartao).mes
    else campos.vencimento = mudancas.data
  }

  const existente = dados.excecoes.find(
    (e) => !e.apagadoEm && e.contaId === conta.id && e.indice === indice,
  )
  if (existente) {
    return { inserir: {}, atualizar: [{ aba: 'excecoes', id: existente.id, campos }] }
  }
  const excecao: ExcecaoParcela = { ...novoRegistro(agora), contaId: conta.id, indice, ...campos }
  return { inserir: { excecoes: [excecao] }, atualizar: [] }
}

function editarEstaEProximas(
  dados: DadosContas,
  conta: Conta,
  indice: number,
  mudancas: Partial<Conta>,
  agora: Agora,
): PlanoDeEscrita {
  const posicao = posicaoDaParcela(conta, cartaoDaConta(conta, dados), indice)
  const mesAnterior = somarMeses(posicao.mesCompetencia, -1)
  const ateMes =
    conta.ateMes !== undefined && conta.ateMes < mesAnterior ? conta.ateMes : mesAnterior
  const encerrar = { aba: 'contas' as const, id: conta.id, campos: { ateMes } }
  if (mudancas.apagadoEm) return { inserir: {}, atualizar: [encerrar] }

  const campos = semCamposDeRegistro(mudancas)
  const base: Conta = { ...conta, ...campos }
  delete base.apagadoEm

  const novoCartao = cartaoDaConta(base, dados)
  let data: Data
  if (campos.data !== undefined) data = campos.data
  else if (novoCartao) {
    data = diaAnterior(datasDaFatura(posicao.mesCompetencia, novoCartao).fechamento)
  } else data = posicao.vencimento

  let serie: { valorTotal: Centavos; parcelas: number; valoresParcelas?: Centavos[] }
  if (base.tipo === 'assinatura') {
    serie = { valorTotal: base.valorTotal, parcelas: base.parcelas }
  } else {
    const parcelasDaSerie = base.tipo === 'avista' ? 1 : Math.max(1, base.parcelas)
    let valores: Centavos[]
    if (campos.valoresParcelas !== undefined) valores = campos.valoresParcelas
    else if (campos.valorTotal !== undefined || campos.parcelas !== undefined) {
      valores = dividirEmParcelas(base.valorTotal, parcelasDaSerie)
    } else valores = valoresDaConta(conta)
    const restantes = valores.slice(indice - 1)
    serie = {
      valorTotal: restantes.reduce((soma, v) => soma + v, 0),
      parcelas: restantes.length,
      valoresParcelas: restantes,
    }
  }

  const nova: Conta = {
    ...base,
    ...novoRegistro(agora),
    ...serie,
    origemId: conta.id,
    data,
    // Parcelas já pagas antes do app que caem na nova regra continuam pagas.
    jaPagas: Math.max(0, conta.jaPagas - (indice - 1)),
  }
  return { inserir: { contas: [nova] }, atualizar: [encerrar] }
}

// Monta o plano de escrita para editar (ou apagar) a regra `contaId` a
// partir da parcela `indice`, no escopo escolhido.
export function editarRegra(
  dados: DadosContas,
  contaId: string,
  indice: number,
  mudancas: Partial<Conta>,
  escopo: EscopoEdicao,
  agora: Agora,
): PlanoDeEscrita {
  if (contaId.startsWith(PREFIXO_DAS) && escopo !== 'este') {
    throw new Error('O DAS muda pelo cadastro da empresa; aqui só dá para editar um mês.')
  }
  const conta = contasComDas(dados).find((c) => c.id === contaId)
  if (!conta) throw new Error(`Conta ${contaId} não encontrada`)

  if (escopo === 'este') return editarSoEsta(dados, conta, indice, mudancas, agora)
  if (escopo === 'proximos') return editarEstaEProximas(dados, conta, indice, mudancas, agora)

  const campos = semCamposDeRegistro(mudancas)
  return { inserir: {}, atualizar: [{ aba: 'contas', id: conta.id, campos }] }
}
