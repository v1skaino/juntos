// Edição de regras de conta com escopo "só esta" / "esta e as próximas" /
// "todas". Devolve o plano de escrita (o que inserir e o que atualizar na
// planilha), sem fazer I/O. Valores e datas de pagamentos nunca mudam. Ver
// "Exclusão e edição" em docs/superpowers/specs/2026-12-11-contas-design.md.
//
// Significado de `mudancas`:
// - `apagadoEm` presente = apagar (só esta → exceção `removida`; esta e as
//   próximas → só encerra a regra; todas → marca a série como apagada).
// - Só esta: `valorTotal` é o valor daquela parcela; `data` é o novo
//   vencimento (sem cartão) ou uma data de compra cuja fatura passa a ser a
//   da parcela (com cartão). `CAMPOS_DA_SERIE` (nome, categoria, dono,
//   emprestado para) mudam a série inteira, no mesmo plano; sem valor nem
//   data, nenhuma exceção é criada.
// - Esta e as próximas: `valorTotal` é o total da série inteira (como no
//   cadastro), redividido e cortado a partir da parcela; `data` é a nova
//   data da parcela editada. Exceções, pagamentos e alocações de dívida das
//   parcelas a partir da editada passam para a regra nova (só muda o
//   ponteiro, nunca valor/data). `CAMPOS_DA_SERIE` mudam também a regra
//   encerrada e as outras da série.
// - Todas: campos de valor (valor, parcelas, data…) mudam só a regra editada;
//   `CAMPOS_DA_SERIE` mudam também as regras ligadas por `origemId`.
// - DAS (`das:<empresaId>`): só esta = exceção; esta e as próximas = nova
//   entrada em `historicoDas` a partir do mês da parcela; todas = novo
//   `dasValor` (e `dasDia` via `dia`), limpando o histórico.

import { somarMeses } from '@/shared/domain/contas/datas'
import { dividirEmParcelas } from '@/shared/domain/contas/dinheiro'
import { dataDeCompraDaFatura, faturaDaCompra } from '@/shared/domain/contas/fatura-calendario'
import { faturaDoMes } from '@/shared/domain/contas/faturas'
import {
  cartaoDaConta,
  contasComDas,
  diaDaSerie,
  excecaoDaParcela,
  PREFIXO_DAS,
  posicaoDaParcela,
  valoresDaConta,
} from '@/shared/domain/contas/ocorrencias'
import type {
  Centavos,
  Conta,
  DadosContas,
  Data,
  Empresa,
  ExcecaoParcela,
  Registro,
} from '@/shared/domain/contas/types'

export type EscopoEdicao = 'este' | 'proximos' | 'todos'

export type Agora = { id: () => string; hoje: Data; quem: string }

export type PlanoDeEscrita = {
  inserir: Partial<DadosContas>
  atualizar: { aba: keyof DadosContas; id: string; campos: object }[]
}

// Campos que, editados em "todas", valem para toda a série (regra original
// e as criadas por "esta e as próximas").
const CAMPOS_DA_SERIE = [
  'descricao',
  'categoriaId',
  'dono',
  'emprestadoPara',
  'apagadoEm',
] as const satisfies readonly (keyof Conta)[]

// Campos de `CAMPOS_DA_SERIE` (menos apagar) presentes em `mudancas`.
function camposDaSerie(mudancas: Partial<Conta>, comApagar: boolean): Partial<Conta> {
  const daSerie: Partial<Conta> = {}
  for (const campo of CAMPOS_DA_SERIE) {
    if (campo === 'apagadoEm' && !comApagar) continue
    if (campo in mudancas) Object.assign(daSerie, { [campo]: mudancas[campo] })
  }
  return daSerie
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

// Campos de registro (id, criadoEm, criadoPor) de um item novo.
export function novoRegistro(agora: Agora): Registro {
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

  // Nome, categoria, dono e "emprestado para" valem para a série inteira
  // mesmo editando uma parcela só (no mesmo plano, tudo ou nada). O DAS não
  // é uma linha de `contas`: lá só a exceção vale.
  const daSerie = conta.id.startsWith(PREFIXO_DAS) ? {} : camposDaSerie(mudancas, false)
  const serie: PlanoDeEscrita['atualizar'] =
    Object.keys(daSerie).length > 0
      ? regrasDaSerie(dados, conta).map((c) => ({
          aba: 'contas' as const,
          id: c.id,
          campos: daSerie,
        }))
      : []
  if (Object.keys(campos).length === 0) return { inserir: {}, atualizar: serie }

  // Atualiza a exceção mais recente (em empate, a última da lista), que é a
  // que vale por último na mesclagem.
  const existente = dados.excecoes
    .filter((e) => !e.apagadoEm && e.contaId === conta.id && e.indice === indice)
    .reduce<ExcecaoParcela | undefined>(
      (maisNova, e) => (maisNova && maisNova.criadoEm > e.criadoEm ? maisNova : e),
      undefined,
    )
  if (existente) {
    return {
      inserir: {},
      atualizar: [{ aba: 'excecoes', id: existente.id, campos }, ...serie],
    }
  }
  const excecao: ExcecaoParcela = { ...novoRegistro(agora), contaId: conta.id, indice, ...campos }
  return { inserir: { excecoes: [excecao] }, atualizar: serie }
}

function editarEstaEProximas(
  dados: DadosContas,
  conta: Conta,
  indice: number,
  mudancas: Partial<Conta>,
  agora: Agora,
): PlanoDeEscrita {
  const cartaoAntigo = cartaoDaConta(conta, dados)
  const posicao = posicaoDaParcela(conta, cartaoAntigo, indice)
  const mesAnterior = somarMeses(posicao.mesCompetencia, -1)
  const ateMes =
    conta.ateMes !== undefined && conta.ateMes < mesAnterior ? conta.ateMes : mesAnterior
  if (mudancas.apagadoEm) {
    return { inserir: {}, atualizar: [{ aba: 'contas', id: conta.id, campos: { ateMes } }] }
  }
  // Nome, categoria, dono e "emprestado para" valem também para os meses de
  // antes (a regra encerrada e as outras regras da série).
  const daSerie = camposDaSerie(mudancas, false)
  const encerrar = { aba: 'contas' as const, id: conta.id, campos: { ateMes, ...daSerie } }
  const outrasDaSerie: PlanoDeEscrita['atualizar'] =
    Object.keys(daSerie).length > 0
      ? regrasDaSerie(dados, conta)
          .filter((c) => c.id !== conta.id)
          .map((c) => ({ aba: 'contas' as const, id: c.id, campos: daSerie }))
      : []

  const campos = semCamposDeRegistro(mudancas)
  const base: Conta = { ...conta, ...campos }
  delete base.apagadoEm

  const novoCartao = cartaoDaConta(base, dados)
  let data: Data
  if (campos.data !== undefined) data = campos.data
  else if (novoCartao) {
    data = dataDeCompraDaFatura(posicao.mesCompetencia, novoCartao)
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
  if (novoCartao) {
    delete nova.dia
  } else {
    // Mantém o dia original da série (ex.: 31) mesmo que `data` tenha caído
    // num mês mais curto.
    nova.dia =
      campos.dia ??
      (campos.data === undefined && !cartaoAntigo ? diaDaSerie(conta) : Number(data.slice(8, 10)))
  }

  const novoIndice = (i: number) => i - (indice - 1)
  const passaParaNova = (contaId: string, i: number) => contaId === conta.id && i >= indice

  // Exceções das parcelas que passam para a regra nova (mescladas por parcela).
  const indicesComExcecao = [
    ...new Set(
      dados.excecoes
        .filter((e) => !e.apagadoEm && passaParaNova(e.contaId, e.indice))
        .map((e) => e.indice),
    ),
  ].sort((a, b) => a - b)
  const excecoes: ExcecaoParcela[] = indicesComExcecao.map((i) => ({
    ...novoRegistro(agora),
    contaId: nova.id,
    indice: novoIndice(i),
    ...excecaoDaParcela(dados.excecoes, conta.id, i),
  }))

  // Pagamentos e alocações de dívida só trocam o ponteiro da parcela.
  const pagamentos: PlanoDeEscrita['atualizar'] = []
  for (const p of dados.pagamentos) {
    if (p.apagadoEm || p.alvo.tipo !== 'parcela') continue
    if (!passaParaNova(p.alvo.contaId, p.alvo.indice)) continue
    pagamentos.push({
      aba: 'pagamentos',
      id: p.id,
      campos: {
        alvo: { tipo: 'parcela', contaId: nova.id, indice: novoIndice(p.alvo.indice) },
      },
    })
  }
  const alocacoes: PlanoDeEscrita['atualizar'] = []
  for (const m of dados.movimentosDivida) {
    if (m.apagadoEm || !m.alocacao) continue
    if (!m.alocacao.comData.some((c) => passaParaNova(c.contaId, c.indice))) continue
    alocacoes.push({
      aba: 'movimentosDivida',
      id: m.id,
      campos: {
        alocacao: {
          ...m.alocacao,
          comData: m.alocacao.comData.map((c) =>
            passaParaNova(c.contaId, c.indice)
              ? { ...c, contaId: nova.id, indice: novoIndice(c.indice) }
              : c,
          ),
        },
      },
    })
  }

  return {
    inserir: { contas: [nova], ...(excecoes.length > 0 && { excecoes }) },
    atualizar: [encerrar, ...outrasDaSerie, ...pagamentos, ...alocacoes],
  }
}

// Regras da mesma série: sobe pelo `origemId` até a original e desce por
// todas as criadas a partir dela.
function regrasDaSerie(dados: DadosContas, conta: Conta): Conta[] {
  const ativas = dados.contas.filter((c) => !c.apagadoEm)
  let raiz = conta
  const vistas = new Set<string>([conta.id])
  while (raiz.origemId) {
    const origem = ativas.find((c) => c.id === raiz.origemId)
    if (!origem || vistas.has(origem.id)) break
    vistas.add(origem.id)
    raiz = origem
  }
  const serie = [raiz]
  const ids = new Set([raiz.id])
  for (let i = 0; i < serie.length; i++) {
    for (const filha of ativas) {
      if (filha.origemId === serie[i].id && !ids.has(filha.id)) {
        ids.add(filha.id)
        serie.push(filha)
      }
    }
  }
  return serie
}

function editarTodas(dados: DadosContas, conta: Conta, mudancas: Partial<Conta>): PlanoDeEscrita {
  const campos = semCamposDeRegistro(mudancas)
  const mudaValor = campos.valorTotal !== undefined || campos.parcelas !== undefined
  if (mudaValor && conta.valoresParcelas && !('valoresParcelas' in campos)) {
    campos.valoresParcelas = undefined
  }

  const daSerie = camposDaSerie(campos, true)
  const outras =
    Object.keys(daSerie).length > 0
      ? regrasDaSerie(dados, conta).filter((c) => c.id !== conta.id)
      : []

  return {
    inserir: {},
    atualizar: [
      { aba: 'contas', id: conta.id, campos },
      ...outras.map((c) => ({ aba: 'contas' as const, id: c.id, campos: daSerie })),
    ],
  }
}

function editarDas(
  conta: Conta,
  empresa: Empresa,
  indice: number,
  mudancas: Partial<Conta>,
  escopo: Exclude<EscopoEdicao, 'este'>,
): PlanoDeEscrita {
  if (escopo === 'todos') {
    const campos = {
      ...(mudancas.valorTotal !== undefined && {
        dasValor: mudancas.valorTotal,
        historicoDas: undefined,
      }),
      ...(mudancas.dia !== undefined && { dasDia: mudancas.dia }),
    }
    if (Object.keys(campos).length === 0) return { inserir: {}, atualizar: [] }
    return { inserir: {}, atualizar: [{ aba: 'empresas', id: empresa.id, campos }] }
  }

  if (mudancas.valorTotal === undefined) {
    throw new Error('Para mudar o DAS a partir de um mês, informe o novo valor.')
  }
  const desdeMes = posicaoDaParcela(conta, undefined, indice).mesCompetencia
  const historicoDas = [
    ...(empresa.historicoDas ?? []).filter((h) => h.desdeMes < desdeMes),
    { desdeMes, valor: mudancas.valorTotal },
  ]
  return { inserir: {}, atualizar: [{ aba: 'empresas', id: empresa.id, campos: { historicoDas } }] }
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
  const conta = contasComDas(dados).find((c) => c.id === contaId)
  if (!conta) throw new Error(`Conta ${contaId} não encontrada`)

  if (escopo === 'este') return editarSoEsta(dados, conta, indice, mudancas, agora)

  const empresa = dados.empresas.find((e) => !e.apagadoEm && PREFIXO_DAS + e.id === contaId)
  if (empresa) return editarDas(conta, empresa, indice, mudancas, escopo)

  if (escopo === 'proximos') return editarEstaEProximas(dados, conta, indice, mudancas, agora)
  return editarTodas(dados, conta, mudancas)
}

const MENSAGEM_FATURA_PAGA =
  'Essa compra já está numa fatura paga. Desmarque o pagamento da fatura primeiro.'

// Faturas pagas (cartão + mês) de `dados`, sem repetir.
function faturasPagas(dados: DadosContas): { cartaoId: string; mes: string }[] {
  const chaves = new Map<string, { cartaoId: string; mes: string }>()
  for (const p of dados.pagamentos) {
    if (p.apagadoEm || p.alvo.tipo !== 'fatura') continue
    chaves.set(`${p.alvo.cartaoId}|${p.alvo.mes}`, { cartaoId: p.alvo.cartaoId, mes: p.alvo.mes })
  }
  return [...chaves.values()]
}

function totalDaFatura(
  dados: DadosContas,
  cartaoId: string,
  mes: string,
  hoje: Data,
): Centavos | undefined {
  try {
    return faturaDoMes(dados, cartaoId, mes, hoje).total
  } catch {
    // cartão sumiu (apagado): conta como fatura alterada
    return undefined
  }
}

// Recusa uma mudança (`antes` → `depois`) que altere o total de alguma
// fatura já paga: o pagamento dela não muda, então o total lançado mudar
// viraria juros ou diferença fantasma. Pega compra editada, apagada, movida
// para dentro de uma fatura paga ou nova com data numa delas; mudar só
// descrição, categoria, dono ou "emprestado para" não mexe em total nenhum.
export function garantirFaturasPagasIntactas(
  antes: DadosContas,
  depois: DadosContas,
  hoje: Data,
): void {
  for (const { cartaoId, mes } of faturasPagas(antes)) {
    const totalAntes = totalDaFatura(antes, cartaoId, mes, hoje)
    if (totalAntes === undefined) continue
    if (totalDaFatura(depois, cartaoId, mes, hoje) !== totalAntes) {
      throw new Error(MENSAGEM_FATURA_PAGA)
    }
  }
}

// Aplica um plano de escrita a uma cópia de `dados` (o que a planilha vai
// ficar depois de gravado): acrescenta os itens de `inserir` e mescla os
// `campos` de `atualizar`, removendo os que vierem `undefined` (célula
// limpa).
export function aplicarPlano(dados: DadosContas, plano: PlanoDeEscrita): DadosContas {
  const resultado: DadosContas = { ...dados }
  const listas = resultado as unknown as Record<string, Registro[]>

  for (const [aba, itens] of Object.entries(plano.inserir)) {
    if (aba === 'config' || !Array.isArray(itens)) continue
    listas[aba] = [...listas[aba], ...(itens as Registro[])]
  }

  for (const { aba, id, campos } of plano.atualizar) {
    if (aba === 'config') continue
    listas[aba] = listas[aba].map((item) => {
      if (item.id !== id) return item
      const novo: Record<string, unknown> = { ...item, ...campos }
      for (const [campo, valor] of Object.entries(campos)) {
        if (valor === undefined) delete novo[campo]
      }
      return novo as Registro
    })
  }

  return resultado
}
