// Contas por pessoa: dívidas e empréstimos combinados (compras "Emprestado
// para" e movimentos de dívida), com itens com data e sem data. Ver "Conta
// por pessoa" e "Empréstimos ('Emprestado para')" em
// docs/superpowers/specs/2026-12-11-contas-design.md.

import { compararDatas, diaAjustado, mesDe, somarMeses } from '@/shared/domain/contas/datas'
import { dividirEmParcelas, formatarReais } from '@/shared/domain/contas/dinheiro'
import { cartaoDaConta, parcelasDaConta } from '@/shared/domain/contas/ocorrencias'
import type { Parcela } from '@/shared/domain/contas/ocorrencias'
import type {
  Centavos,
  DadosContas,
  Data,
  Mes,
  MovimentoDivida,
} from '@/shared/domain/contas/types'

export type ItemComData = Parcela & { pago: Centavos }

export type ContaPessoa = {
  pessoaId: string
  sentido: 'devemos' | 'devem'
  credor: string
  total: Centavos
  /** Tudo o que já entrou na conta (itens com data + empréstimos sem data),
   *  antes de qualquer abatimento: o "de R$ Y" do "falta X de Y". */
  devido: Centavos
  esteMes: Centavos
  semData: Centavos
  atrasado: Centavos
  quitada: boolean
  itensComData: ItemComData[]
  movimentos: MovimentoDivida[]
}

function ativo(item: { apagadoEm?: string }): boolean {
  return !item.apagadoEm
}

function dataNoMes(mes: Mes, dia: number): Data {
  const [ano, mes1a12] = mes.split('-').map(Number)
  return diaAjustado(ano, mes1a12, dia)
}

// Vencimento da parcela `indice` (0-based) de um empréstimo parcelado
// combinado: mesmo dia de `primeiroVencimento`, `indice` meses depois
// (ajustado ao fim do mês quando ele não existe).
function vencimentoDoMovimento(primeiroVencimento: Data, indice: number): Data {
  const dia = Number(primeiroVencimento.slice(8, 10))
  return dataNoMes(somarMeses(mesDe(primeiroVencimento), indice), dia)
}

// Quanto falta de um item com data (nunca negativo).
function emAberto(item: { valor: Centavos }, pago: Centavos): Centavos {
  return Math.max(0, item.valor - pago)
}

type Grupo = {
  pessoaId: string
  sentido: 'devemos' | 'devem'
  credor: string
  itensComData: ItemComData[]
  movimentos: MovimentoDivida[]
}

// Soma dos abatimentos (devoluções) alocados a um item com data específico.
function pagoDoItem(abatimentos: MovimentoDivida[], contaId: string, indice: number): Centavos {
  return abatimentos.reduce(
    (soma, m) =>
      soma +
      (m.alocacao?.comData.find((c) => c.contaId === contaId && c.indice === indice)?.valor ?? 0),
    0,
  )
}

// Contas por pessoa (uma por pessoa + sentido + credor — o membro do casal
// que emprestou/é credor nesse grupo, já que a mesma pessoa pode dever a mais
// de um do casal ao mesmo tempo): itens com data (parcelas de compras
// "Emprestado para" e de empréstimos parcelados combinados) e sem data
// (empréstimos avulsos menos os abatimentos alocados a eles), com totais e
// atraso. `pessoaId` é o id de `Pessoa` ou um e-mail do casal.
export function contasPorPessoa(dados: DadosContas, mes: Mes, hoje: Data): ContaPessoa[] {
  const grupos = new Map<string, Grupo>()

  function grupo(pessoaId: string, sentido: 'devemos' | 'devem', credor: string): Grupo {
    const chave = `${pessoaId}|${sentido}|${credor}`
    const existente = grupos.get(chave)
    if (existente) return existente
    const novo: Grupo = { pessoaId, sentido, credor, itensComData: [], movimentos: [] }
    grupos.set(chave, novo)
    return novo
  }

  const abatimentosAtivos = dados.movimentosDivida.filter(
    (m) => ativo(m) && m.tipo === 'abatimento',
  )
  function abatimentosDoGrupo(
    pessoaId: string,
    sentido: 'devemos' | 'devem',
    credor: string,
  ): MovimentoDivida[] {
    return abatimentosAtivos.filter(
      (m) => m.pessoaId === pessoaId && m.sentido === sentido && m.credor === credor,
    )
  }

  // Assinatura emprestada só conta até o mês de hoje (as próximas ainda não
  // aconteceram); à vista e parcelada trazem todas as parcelas (o
  // `parcelasDaConta` só usa este limite em assinaturas). Assim o total não
  // depende do mês escolhido na tela.
  const horizonte = mesDe(hoje)

  for (const conta of dados.contas) {
    if (!ativo(conta) || !conta.emprestadoPara) continue
    const cartao = cartaoDaConta(conta, dados)
    const credor = cartao?.dono ?? conta.dono
    const g = grupo(conta.emprestadoPara, 'devem', credor)
    const abatimentos = abatimentosDoGrupo(g.pessoaId, g.sentido, g.credor)
    for (const parcela of parcelasDaConta(conta, dados, horizonte)) {
      if (parcela.anteriorAoInicio) continue
      g.itensComData.push({
        ...parcela,
        pago: pagoDoItem(abatimentos, parcela.contaId, parcela.indice),
      })
    }
  }

  for (const mov of dados.movimentosDivida) {
    if (!ativo(mov)) continue
    const g = grupo(mov.pessoaId, mov.sentido, mov.credor)
    g.movimentos.push(mov)

    if (mov.tipo === 'emprestimo' && mov.parcelas && mov.primeiroVencimento) {
      const abatimentos = abatimentosDoGrupo(g.pessoaId, g.sentido, g.credor)
      const valores = dividirEmParcelas(mov.valor, mov.parcelas)
      for (let indice = 0; indice < mov.parcelas; indice++) {
        const vencimento = vencimentoDoMovimento(mov.primeiroVencimento, indice)
        if (compararDatas(vencimento, dados.config.dataInicio) < 0) continue
        g.itensComData.push({
          contaId: mov.id,
          indice: indice + 1,
          total: mov.parcelas,
          valor: valores[indice],
          vencimento,
          mesCompetencia: mesDe(vencimento),
          anteriorAoInicio: false,
          pago: pagoDoItem(abatimentos, mov.id, indice + 1),
        })
      }
    }
  }

  return [...grupos.values()].map((g) => {
    const itensComData = [...g.itensComData].sort((a, b) =>
      compararDatas(a.vencimento, b.vencimento),
    )

    const esteMes = itensComData
      .filter((i) => i.mesCompetencia === mes)
      .reduce((soma, i) => soma + emAberto(i, i.pago), 0)

    // Nada vencido antes do início do uso do app fica atrasado.
    const atrasado = itensComData
      .filter(
        (i) =>
          compararDatas(i.vencimento, hoje) < 0 &&
          compararDatas(i.vencimento, dados.config.dataInicio) >= 0,
      )
      .reduce((soma, i) => soma + emAberto(i, i.pago), 0)

    const semDataBruto = g.movimentos
      .filter((m) => m.tipo === 'emprestimo' && !(m.parcelas && m.primeiroVencimento))
      .reduce((soma, m) => soma + m.valor, 0)
    const semDataAbatido = g.movimentos
      .filter((m) => m.tipo === 'abatimento')
      .reduce((soma, m) => soma + (m.alocacao?.semData ?? 0), 0)
    const semData = semDataBruto - semDataAbatido

    const totalComData = itensComData.reduce((soma, i) => soma + emAberto(i, i.pago), 0)
    const total = totalComData + semData
    const devido = itensComData.reduce((soma, i) => soma + i.valor, 0) + semDataBruto

    return {
      pessoaId: g.pessoaId,
      sentido: g.sentido,
      credor: g.credor,
      total,
      devido,
      esteMes,
      semData,
      atrasado,
      quitada: total <= 0,
      itensComData,
      movimentos: g.movimentos,
    }
  })
}

// Divisão de uma devolução escolhida pelo usuário: quanto abate o sem data e
// quanto vai para cada item com data.
export type EscolhaDevolucao = {
  semData: Centavos
  comData: { contaId: string; indice: number; valor: Centavos }[]
}

// Valida a divisão escolhida pelo usuário: tem que fechar com o valor
// devolvido e não pode passar do que falta em cada item nem no sem data.
function validarEscolha(conta: ContaPessoa, valor: Centavos, escolha: EscolhaDevolucao): void {
  const somaComData = escolha.comData.reduce((soma, c) => soma + c.valor, 0)
  if (escolha.semData + somaComData !== valor) {
    throw new Error('A divisão não fecha com o valor da devolução.')
  }
  if (escolha.semData > conta.semData) {
    throw new Error('A divisão passa do que falta.')
  }
  // O mesmo item pode vir em mais de uma linha: soma as partes antes de
  // comparar com o que falta nele.
  const porItem = new Map<string, { contaId: string; indice: number; valor: Centavos }>()
  for (const c of escolha.comData) {
    const chave = `${c.contaId}|${c.indice}`
    const atual = porItem.get(chave)
    porItem.set(chave, { ...c, valor: (atual?.valor ?? 0) + c.valor })
  }
  for (const c of porItem.values()) {
    const item = conta.itensComData.find((i) => i.contaId === c.contaId && i.indice === c.indice)
    if (!item || c.valor > emAberto(item, item.pago)) {
      throw new Error('A divisão passa do que falta.')
    }
  }
}

// Devolução/pagamento de uma conta por pessoa: por padrão, quita primeiro os
// itens com data já atrasados (meses anteriores a `mes`, mais antigos
// primeiro), depois os itens com data do próprio `mes`, depois os itens com
// data futuros (mais antigos primeiro), e só o resto abate o sem data — que
// assim nunca passa do que falta nele (o valor já não passa do total); com
// `escolha`, usa a divisão informada pelo usuário (validada contra o que
// ainda falta).
export function alocarDevolucao(
  conta: ContaPessoa,
  valor: Centavos,
  mes: Mes,
  escolha?: EscolhaDevolucao,
): MovimentoDivida['alocacao'] {
  if (valor > conta.total) {
    throw new Error(`O valor é maior que o que falta (${formatarReais(conta.total)}).`)
  }

  if (escolha) {
    validarEscolha(conta, valor, escolha)
    return { semData: escolha.semData, comData: [...escolha.comData] }
  }

  const porVencimento = (a: ItemComData, b: ItemComData) =>
    compararDatas(a.vencimento, b.vencimento)
  const atrasados = conta.itensComData.filter((i) => i.mesCompetencia < mes).sort(porVencimento)
  const doMes = conta.itensComData.filter((i) => i.mesCompetencia === mes).sort(porVencimento)
  const futuros = conta.itensComData.filter((i) => i.mesCompetencia > mes).sort(porVencimento)

  let restante = valor
  const comData: { contaId: string; indice: number; valor: Centavos }[] = []

  for (const item of [...atrasados, ...doMes, ...futuros]) {
    if (restante <= 0) break
    const faltante = emAberto(item, item.pago)
    if (faltante <= 0) continue
    const aplicado = Math.min(restante, faltante)
    comData.push({ contaId: item.contaId, indice: item.indice, valor: aplicado })
    restante -= aplicado
  }

  return { semData: restante, comData }
}
