// Peças comuns dos comandos das contas. Um comando recebe os dados atuais, o
// pedido e o `Agora` (hoje, quem e gerador de id) e devolve o que gravar —
// sem React, sem I/O. Regra violada = `Error` com a mensagem para a tela.

import {
  aplicarPlano,
  garantirFaturasPagasIntactas,
  novoRegistro,
  type Agora,
  type PlanoDeEscrita,
} from '@/shared/domain/contas/editar-regra'
import type { Parcela } from '@/shared/domain/contas/ocorrencias'
import { estadoDaParcela } from '@/shared/domain/contas/pagamentos'
import type {
  Centavos,
  Config,
  DadosContas,
  Data,
  Pagamento,
  Registro,
} from '@/shared/domain/contas/types'

export { novoRegistro }

/** Item a salvar: sem `id` cria um novo; com `id` existente, atualiza. */
export type ParaSalvar<T extends Registro> = Omit<T, keyof Registro> & Partial<Registro>

// O que um comando monta a partir dos dados atuais: o plano de escrita, se é
// uma exclusão (que pode ser desfeita), o valor devolvido a quem chamou e a
// config nova (a aba de configuração não tem `id`, vai à parte).
export type ResultadoComando<T = void> = {
  plano: PlanoDeEscrita
  exclusao?: boolean
  valor?: T
  config?: Config
}

export type AbaDeRegistros = Exclude<keyof DadosContas, 'config'>

type ItemDaAba<A extends AbaDeRegistros> = DadosContas[A][number]

export const PLANO_VAZIO: PlanoDeEscrita = { inserir: {}, atualizar: [] }

export const MENSAGEM_JA_PAGA = 'Essa conta já está paga.'

const CAMPOS_DE_REGISTRO = new Set(['id', 'criadoEm', 'criadoPor'])

export function ativo(item: { apagadoEm?: string }): boolean {
  return !item.apagadoEm
}

export function lista(dados: DadosContas, aba: AbaDeRegistros): Registro[] {
  return dados[aba] as Registro[]
}

// Plano que só insere `item` em `aba`.
export function planoInserir<A extends AbaDeRegistros>(aba: A, item: ItemDaAba<A>): PlanoDeEscrita {
  return { inserir: { [aba]: [item] }, atualizar: [] }
}

// Campos que mudaram de `anterior` para `novo` (fora id/criadoEm/criadoPor).
// Campo que sumiu em `novo` vem como `undefined`, o que limpa a célula.
export function diferencas(anterior: object, novo: object): Record<string, unknown> {
  const a = anterior as Record<string, unknown>
  const n = novo as Record<string, unknown>
  const campos: Record<string, unknown> = {}
  for (const chave of new Set([...Object.keys(a), ...Object.keys(n)])) {
    if (CAMPOS_DE_REGISTRO.has(chave)) continue
    if (JSON.stringify(a[chave]) !== JSON.stringify(n[chave])) campos[chave] = n[chave]
  }
  return campos
}

// Cria (sem `id`, ou com um `id` que não existe) ou atualiza só os campos
// que mudaram de um registro. Marcar `apagadoEm` num registro ativo é uma
// exclusão.
export function montarSalvar<A extends AbaDeRegistros>(
  dados: DadosContas,
  aba: A,
  item: ParaSalvar<ItemDaAba<A>>,
  agora: Agora,
): ResultadoComando<ItemDaAba<A>> {
  type T = ItemDaAba<A>
  const existente = item.id ? lista(dados, aba).find((i) => i.id === item.id) : undefined
  if (!existente) {
    const novo = { ...item, ...novoRegistro(agora), ...(item.id && { id: item.id }) } as T
    return { plano: planoInserir(aba, novo), valor: novo }
  }

  const campos = diferencas(existente, item)
  if (Object.keys(campos).length === 0) {
    return { plano: PLANO_VAZIO, valor: existente as T }
  }
  const plano: PlanoDeEscrita = { inserir: {}, atualizar: [{ aba, id: existente.id, campos }] }
  const salvo = lista(aplicarPlano(dados, plano), aba).find((i) => i.id === existente.id) as T
  return { plano, valor: salvo, exclusao: !!campos.apagadoEm && !existente.apagadoEm }
}

// Aplica `plano` e recusa se ele mudar o total de alguma fatura já paga.
// Devolve os dados como ficam depois do plano.
export function aplicarSemMexerEmFaturaPaga(
  dados: DadosContas,
  plano: PlanoDeEscrita,
  hoje: Data,
): DadosContas {
  const depois = aplicarPlano(dados, plano)
  garantirFaturasPagasIntactas(dados, depois, hoje)
  return depois
}

// Recusa pagar de novo uma parcela que já tem pagamento.
export function garantirNaoPaga(parcela: Parcela, dados: DadosContas, hoje: Data): void {
  if (estadoDaParcela(parcela, dados, hoje).pagamento) throw new Error(MENSAGEM_JA_PAGA)
}

// Resultado de uma validação do domínio que não lança: erro vira `Error`.
export function exigirValido(validacao: { ok: true } | { ok: false; mensagem: string }): void {
  if (!validacao.ok) throw new Error(validacao.mensagem)
}

// Pagamento novo feito agora por quem está usando.
export function novoPagamento(
  agora: Agora,
  alvo: Pagamento['alvo'],
  valor: Centavos,
  data: Data,
): Pagamento {
  return { ...novoRegistro(agora), alvo, valor, data, quem: agora.quem }
}
