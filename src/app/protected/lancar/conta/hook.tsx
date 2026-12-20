import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useVoltar } from '@/app/protected/lancar/campos'
import type { OpcaoPilula } from '@/shared/components/contas/pilulas'
import type { ParaSalvar } from '@/shared/domain/contas/comandos'
import { diaAjustado, mesDe, somarMeses } from '@/shared/domain/contas/datas'
import { dividirEmParcelas, formatarReais } from '@/shared/domain/contas/dinheiro'
import { parcelaBaseEAtual, type EscopoEdicao } from '@/shared/domain/contas/editar-regra'
import {
  dataDeCompraDaFatura,
  datasDaFatura,
  faturaDaCompra,
  faturaSeguinte,
} from '@/shared/domain/contas/fatura-calendario'
import {
  cartaoDaConta,
  diaDaSerie,
  posicaoDaParcela,
  valoresDaConta,
} from '@/shared/domain/contas/ocorrencias'
import type { Cartao, Centavos, Conta, Data, Dono, Mes } from '@/shared/domain/contas/types'
import { validarConta } from '@/shared/domain/contas/validacoes'
import { useAcao } from '@/shared/hooks/use-acao'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import { usePessoasDoCasal } from '@/shared/hooks/use-pessoas-do-casal'
import { useSession } from '@/shared/hooks/use-session'
import { hojeLocal } from '@/shared/utils/hoje-local'

export type TipoConta = Conta['tipo']

const SEM_CARTAO = ''

const TIPOS_DE_CONTA: Record<TipoConta, string> = {
  avista: 'À vista',
  parcelada: 'Parcelada',
  assinatura: 'Assinatura',
}
const MAIS = '__mais'
const CATEGORIAS_VISIVEIS = 6

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

function numeroDoMes(mes: Mes): number {
  return Number(mes.slice(5, 7))
}

function anoDoMes(mes: Mes): number {
  return Number(mes.slice(0, 4))
}

// Distância em meses de `a` até `b`.
function mesesEntre(a: Mes, b: Mes): number {
  return (anoDoMes(b) - anoDoMes(a)) * 12 + numeroDoMes(b) - numeroDoMes(a)
}

// "janeiro" (perto de hoje) ou "janeiro de 2028" (longe).
function nomeDoMes(mes: Mes, hoje: Data): string {
  const nome = MESES[numeroDoMes(mes) - 1]
  const distancia = mesesEntre(mesDe(hoje), mes)
  return distancia >= -6 && distancia <= 11 ? nome : `${nome} de ${anoDoMes(mes)}`
}

// "jan" ou "jan/2028" quando o ano é outro que o de `referencia`.
function abreviado(mes: Mes, referencia: Mes): string {
  const curto = MESES[numeroDoMes(mes) - 1].slice(0, 3)
  return anoDoMes(mes) === anoDoMes(referencia) ? curto : `${curto}/${anoDoMes(mes)}`
}

// "10/jan".
function diaEMes(data: Data): string {
  return `${data.slice(8, 10)}/${MESES[Number(data.slice(5, 7)) - 1].slice(0, 3)}`
}

// Sem cartão, o padrão é o dia 10 do mês seguinte ao cadastro.
function vencimentoPadrao(hoje: Data): Data {
  const [ano, mes] = somarMeses(mesDe(hoje), 1).split('-').map(Number)
  return diaAjustado(ano, mes, 10)
}

function inteiro(texto: string): number {
  return texto.trim() === '' ? Number.NaN : Number(texto)
}

// Explicação ao vivo de onde a conta cai, sempre a partir do calendário do
// domínio (fatura da compra, faturas seguintes, posição de cada parcela).
function explicar(conta: Conta, cartao: Cartao | undefined, hoje: Data): string | null {
  const n = conta.tipo === 'parcelada' && Number.isInteger(conta.parcelas) ? conta.parcelas : 1
  if (cartao) {
    const fatura = faturaDaCompra(conta.data, cartao)
    const vence = datasDaFatura(fatura.mes, cartao).vencimento
    let texto = `Cai na fatura de ${nomeDoMes(fatura.mes, hoje)} (vence ${diaEMes(vence)}).`
    if (conta.tipo === 'assinatura') texto += ' Repete todo mês.'
    if (conta.tipo === 'parcelada' && n > 1) {
      const ultima = faturaSeguinte(fatura.mes, n - 1)
      texto += ` 1ª parcela em ${abreviado(fatura.mes, fatura.mes)}, última em ${abreviado(ultima, fatura.mes)}.`
    }
    return texto
  }
  if (conta.tipo === 'assinatura') return `Repete todo mês, no dia ${diaDaSerie(conta)}.`
  if (conta.tipo === 'parcelada' && n > 1) {
    const primeira = posicaoDaParcela(conta, undefined, 1).vencimento
    const ultima = posicaoDaParcela(conta, undefined, n).vencimento
    return `1ª parcela em ${diaEMes(primeira)}, última em ${diaEMes(ultima)}${
      anoDoMes(mesDe(ultima)) !== anoDoMes(mesDe(primeira)) ? `/${ultima.slice(0, 4)}` : ''
    }.`
  }
  return null
}

function ativo(item: { apagadoEm?: string }): boolean {
  return !item.apagadoEm
}

// Campo vazio na planilha e o valor "zero" que a tela mostra são a mesma
// coisa: não vira mudança.
const CAMPOS_NORMALIZADOS = [
  'jaPagas',
  'categoriaId',
  'emprestadoPara',
  'cartaoId',
  'dia',
  'parcelas',
  'valoresParcelas',
] as const

function normal(campo: string, v: unknown): unknown {
  if (campo === 'jaPagas') return v ?? 0
  if (campo === 'valoresParcelas') return v === undefined ? '' : JSON.stringify(v)
  return v ?? ''
}

function manterOQueNaoMudou(conta: ParaSalvar<Conta>, existente: Conta): ParaSalvar<Conta> {
  const resultado = { ...conta } as Record<string, unknown>
  const antes = existente as unknown as Record<string, unknown>
  for (const campo of CAMPOS_NORMALIZADOS) {
    if (normal(campo, resultado[campo]) !== normal(campo, antes[campo])) continue
    if (antes[campo] === undefined) delete resultado[campo]
    else resultado[campo] = antes[campo]
  }
  if (existente.descricao.trim() === conta.descricao) resultado.descricao = existente.descricao
  return resultado as ParaSalvar<Conta>
}

// Nada mudou entre a conta montada e a que já existe?
function igual(a: ParaSalvar<Conta>, b: Conta): boolean {
  const x = a as Record<string, unknown>
  const y = b as unknown as Record<string, unknown>
  const chaves = new Set([...Object.keys(x), ...Object.keys(y)])
  return [...chaves].every((k) => JSON.stringify(x[k]) === JSON.stringify(y[k]))
}

export function useLancarContaPage() {
  useCena('topo')

  const { dados, acoes } = useContas()
  const { user } = useSession()
  const casal = usePessoasDoCasal(dados)
  const [params] = useSearchParams()
  const voltar = useVoltar('/contas')
  const hoje = hojeLocal()

  const editarId = params.get('editar')
  const indice = Math.max(1, Number(params.get('indice')) || 1)
  const existente = editarId ? dados?.contas.find((c) => c.id === editarId && ativo(c)) : undefined
  const naoEncontrada = editarId !== null && !existente
  // Editando uma parcela de parcelada ou assinatura: valor e data são os
  // daquela parcela (o total da compra aparece à parte).
  const modoParcela = existente !== undefined && existente.tipo !== 'avista'
  // A parcela como está hoje (com as exceções), pelo domínio.
  const original =
    existente && dados && modoParcela
      ? parcelaBaseEAtual(dados, existente, indice).atual
      : undefined
  // No cartão o campo de data é a data da compra (a da regra); a fatura da
  // parcela sai dela. Sem cartão, é o vencimento da própria parcela.
  const cartaoOriginal = existente && dados ? cartaoDaConta(existente, dados) : undefined
  const dataPelaCompra = modoParcela && cartaoOriginal !== undefined
  const comTotal = modoParcela && existente?.tipo === 'parcelada'

  const [valor, setValorBruto] = useState<Centavos | null>(
    original ? original.valor : (existente?.valorTotal ?? null),
  )
  const [total, setTotalBruto] = useState<Centavos | null>(existente?.valorTotal ?? null)
  const [ultimoEditado, setUltimoEditado] = useState<'parcela' | 'total' | null>(null)
  const [tipo, setTipo] = useState<TipoConta>(existente?.tipo ?? 'avista')
  const [descricao, setDescricao] = useState(existente?.descricao ?? '')
  const [parcelasTexto, setParcelasTextoBruto] = useState(
    existente?.tipo === 'parcelada' ? String(existente.parcelas) : '2',
  )
  const [jaPagasTexto, setJaPagasTexto] = useState(String(existente?.jaPagas ?? 0))
  const [dono, setDono] = useState<Dono>(existente?.dono ?? user?.email ?? 'junto')
  const [categoriaId, setCategoriaId] = useState<string | null>(existente?.categoriaId || null)
  const [todasCategorias, setTodasCategorias] = useState(false)
  const [cartaoId, setCartaoId] = useState<string>(existente?.cartaoId ?? SEM_CARTAO)
  const [dataEscolhida, setDataEscolhida] = useState<Data | null>(
    original && !dataPelaCompra ? original.vencimento : (existente?.data ?? null),
  )
  const [emprestadoPara, setEmprestadoPara] = useState<string | null>(
    existente?.emprestadoPara ?? null,
  )
  const [faltando, setFaltando] = useState<string | null>(null)
  const [perguntando, setPerguntando] = useState(false)

  // O cartão da conta editada aparece mesmo arquivado ou apagado (a conta
  // continua nele); para lançar algo novo, só os ativos.
  const cartoesAtivos = (dados?.cartoes ?? []).filter(
    (c) => c.id === existente?.cartaoId || (ativo(c) && !c.arquivadoEm),
  )
  const cartao = cartoesAtivos.find((c) => c.id === cartaoId)
  const comCartao =
    cartao !== undefined || (cartaoId !== SEM_CARTAO && cartaoId === existente?.cartaoId)
  const data = dataEscolhida ?? (cartao ? hoje : vencimentoPadrao(hoje))

  const categorias = (dados?.categorias ?? []).filter(
    (c) => ativo(c) && c.tipo === 'gasto' && (!c.escondida || c.id === categoriaId),
  )
  const posicaoDaEscolhida = categorias.findIndex((c) => c.id === categoriaId)
  const mostrarTodas =
    todasCategorias ||
    categorias.length <= CATEGORIAS_VISIVEIS + 1 ||
    posicaoDaEscolhida >= CATEGORIAS_VISIVEIS
  const opcoesCategoria: OpcaoPilula<string>[] = [
    ...(mostrarTodas ? categorias : categorias.slice(0, CATEGORIAS_VISIVEIS)).map((c) => ({
      valor: c.id,
      rotulo: c.nome,
    })),
    ...(mostrarTodas ? [] : [{ valor: MAIS, rotulo: '+ mais' }]),
  ]

  const opcoesDono: OpcaoPilula<string>[] = [
    ...casal.map((m) => ({ valor: m.email, rotulo: m.nome })),
    { valor: 'junto', rotulo: 'junto$' },
  ]
  const opcoesPagamento: OpcaoPilula<string>[] = [
    { valor: SEM_CARTAO, rotulo: 'Sem cartão' },
    ...cartoesAtivos.map((c) => ({
      valor: c.id,
      rotulo: c.apagadoEm ? `${c.apelido} (apagado)` : c.apelido,
    })),
  ]

  const parcelas = inteiro(parcelasTexto)
  const jaPagas = inteiro(jaPagasTexto)
  // Total da série: o campo "Total da compra" ao editar uma parcela, ou o
  // valor grande numa conta nova/à vista.
  const totalDaSerie = comTotal ? total : valor

  // Mudou o total (ou as parcelas): a parcela editada passa a ser a parte
  // dela na nova divisão, sempre pelo `dividirEmParcelas` do domínio.
  function reparte(novoTotal: Centavos | null, n: number) {
    if (novoTotal === null || novoTotal <= 0 || !Number.isInteger(n) || n < indice) return
    setValorBruto(dividirEmParcelas(novoTotal, n)[indice - 1])
  }

  function setValor(v: Centavos | null) {
    setValorBruto(v)
    if (modoParcela) setUltimoEditado('parcela')
  }

  function setTotal(t: Centavos | null) {
    setTotalBruto(t)
    setUltimoEditado('total')
    reparte(t, parcelas)
  }

  function setParcelasTexto(texto: string) {
    setParcelasTextoBruto(texto)
    if (comTotal && ultimoEditado !== 'parcela') {
      setUltimoEditado('total')
      reparte(total, inteiro(texto))
    }
  }

  const textoParcelas = (() => {
    if (totalDaSerie === null || totalDaSerie <= 0 || !Number.isInteger(parcelas) || parcelas < 1) {
      return null
    }
    const valores = dividirEmParcelas(totalDaSerie, parcelas)
    const texto = `${parcelas}x de ${formatarReais(valores[parcelas - 1])}`
    return valores[0] === valores[parcelas - 1]
      ? texto
      : `${texto} (1ª de ${formatarReais(valores[0])})`
  })()
  const textoJaPaguei = `${Number.isInteger(jaPagas) ? jaPagas : 0} de ${
    Number.isInteger(parcelas) ? parcelas : 0
  }`

  const parcelaMudou = original !== undefined && valor !== original.valor
  const dataMudou =
    original !== undefined && data !== (dataPelaCompra ? existente?.data : original.vencimento)
  // Fatura da parcela editada (cartão): a da nova data da compra, contando
  // `indice − 1` faturas depois; sem mexer na data, a que ela tem hoje.
  const faturaDaParcela =
    dataPelaCompra && cartao && original
      ? dataMudou
        ? faturaSeguinte(faturaDaCompra(data, cartao).mes, indice - 1)
        : original.mesFatura
      : undefined
  const mudouAEstrutura =
    existente !== undefined &&
    (tipo !== existente.tipo ||
      (cartaoId || undefined) !== existente.cartaoId ||
      (tipo === 'parcelada' && parcelas !== existente.parcelas))

  // A data da parcela como o domínio espera: sem cartão é o vencimento; no
  // cartão, uma data de compra que cai na fatura da parcela.
  function dataDaParcelaParaODominio(): Data {
    if (cartao && faturaDaParcela) return dataDeCompraDaFatura(faturaDaParcela, cartao)
    return data
  }

  // A data da regra (1ª parcela) que põe a parcela `indice` na data escolhida.
  function dataDaRegraPelaParcela(): Data {
    if (dataPelaCompra) return data
    const mesDaPrimeira = somarMeses(mesDe(data), -(indice - 1))
    if (cartao) return dataDeCompraDaFatura(mesDaPrimeira, cartao)
    const [ano, mes] = mesDaPrimeira.split('-').map(Number)
    return diaAjustado(ano, mes, Number(data.slice(8, 10)))
  }

  // A conta como ficaria salva no escopo pedido (ver o contrato em
  // `editar-regra.ts`). Na edição, parte da conta existente (campos que a
  // tela não mostra continuam como estão).
  function montar(escopo: EscopoEdicao = 'todos'): ParaSalvar<Conta> {
    const base: ParaSalvar<Conta> = existente
      ? { ...existente }
      : ({ jaPagas: 0 } as ParaSalvar<Conta>)
    const numeroDeParcelas =
      tipo === 'parcelada'
        ? parcelas
        : tipo === 'assinatura'
          ? existente && existente.tipo === 'assinatura'
            ? existente.parcelas
            : 1
          : 1
    const conta: ParaSalvar<Conta> = {
      ...base,
      descricao: descricao.trim(),
      tipo,
      valorTotal: valor ?? 0,
      parcelas: numeroDeParcelas,
      jaPagas: tipo === 'parcelada' ? (Number.isInteger(jaPagas) ? jaPagas : 0) : 0,
      data,
      dono,
      categoriaId: categoriaId ?? '',
    }
    if (comCartao) conta.cartaoId = cartaoId
    else delete conta.cartaoId
    if (emprestadoPara) conta.emprestadoPara = emprestadoPara
    else delete conta.emprestadoPara

    if (!existente) return conta

    if (modoParcela && original) {
      if (escopo === 'este') {
        // Só a parcela: valor e vencimento dela; o resto da regra fica.
        conta.tipo = existente.tipo
        conta.parcelas = existente.parcelas
        conta.jaPagas = existente.jaPagas
        if (existente.cartaoId) conta.cartaoId = existente.cartaoId
        else delete conta.cartaoId
        // O domínio compara com a parcela como está (exceções incluídas).
        conta.valorTotal = valor ?? 0
        conta.data = dataDaParcelaParaODominio()
      } else if (escopo === 'proximos') {
        conta.data = dataMudou ? dataDaParcelaParaODominio() : existente.data
        conta.valorTotal = existente.valorTotal
        if (ultimoEditado === 'parcela' && parcelaMudou && valor !== null) {
          if (tipo === 'parcelada') {
            const antes = valoresDaConta(existente).slice(0, indice - 1)
            const daqui = Array.from({ length: parcelas - (indice - 1) }, () => valor)
            conta.valoresParcelas = [...antes, ...daqui]
          } else conta.valorTotal = valor
        } else if (ultimoEditado === 'total' && total !== null) {
          conta.valorTotal = total
        }
      } else {
        conta.data = dataMudou ? dataDaRegraPelaParcela() : existente.data
        conta.valorTotal = existente.valorTotal
        if (ultimoEditado === 'parcela' && parcelaMudou && valor !== null) {
          conta.valorTotal = tipo === 'parcelada' ? valor * parcelas : valor
        } else if (ultimoEditado === 'total' && total !== null) {
          conta.valorTotal = total
        }
      }
    }

    // Mudou o total ou o número de parcelas: os valores à mão de cada
    // parcela deixam de valer (salvo os que a própria edição montou); mudou
    // a data da regra: o dia da série vem dela.
    const mudouSerie =
      conta.valorTotal !== existente.valorTotal || conta.parcelas !== existente.parcelas
    if (mudouSerie && conta.valoresParcelas === existente.valoresParcelas) {
      delete conta.valoresParcelas
    }
    if (conta.data !== existente.data && escopo === 'todos') delete conta.dia
    return manterOQueNaoMudou(conta, existente)
  }

  const rascunho = {
    ...montar(),
    ...(modoParcela && { data, valorTotal: totalDaSerie ?? 0 }),
    id: existente?.id ?? 'rascunho',
  } as Conta
  const explicacao = (() => {
    if (modoParcela && cartao && faturaDaParcela) {
      const vence = datasDaFatura(faturaDaParcela, cartao).vencimento
      return `A parcela ${indice} fica na fatura de ${nomeDoMes(faturaDaParcela, hoje)} (vence ${diaEMes(vence)}).`
    }
    if (modoParcela) return null
    return explicar(rascunho, cartao, hoje)
  })()

  const salvar = useAcao(
    async (conta: ParaSalvar<Conta>, escopo?: EscopoEdicao, indiceDaParcela?: number) => {
      validarConta(conta, existente)
      if (escopo) await acoes.salvarConta(conta, escopo, indiceDaParcela)
      else await acoes.salvarConta(conta)
    },
  )

  function oQueFalta(): string | null {
    if (valor === null || valor === 0) return 'Preencha o valor.'
    if (comTotal && (total === null || total === 0)) return 'Preencha o total da compra.'
    if (descricao.trim() === '') return 'Preencha a descrição.'
    if (!categoriaId) return 'Escolha uma categoria.'
    return null
  }

  async function tocarSalvar() {
    const falta = oQueFalta()
    setFaltando(falta)
    salvar.limpar()
    if (falta) return
    if (existente && igual(montar('todos'), existente) && !parcelaMudou && !dataMudou) {
      voltar()
      return
    }
    if (modoParcela) {
      setPerguntando(true)
      return
    }
    if (await salvar.executar(montar())) voltar()
  }

  async function escolherEscopo(escopo: EscopoEdicao) {
    setPerguntando(false)
    if (await salvar.executar(montar(escopo), escopo, indice)) voltar()
  }

  // O que muda, e onde: nome, categoria, dono e "emprestado para" valem
  // para todos os meses; valor, data, parcelas e pagamento, para os meses
  // escolhidos na pergunta.
  function mudancas(): string[] {
    if (!existente) return []
    const lista: string[] = []
    const escolhidos = ' (nos meses que você escolher)'
    const todos = ' (todos os meses)'
    const conta = montar('todos')
    if (parcelaMudou && original && valor !== null) {
      const rotulo = existente.tipo === 'assinatura' ? 'Valor do mês' : 'Valor desta parcela'
      lista.push(
        `${rotulo}: ${formatarReais(original.valor)} → ${formatarReais(valor)}${escolhidos}`,
      )
    }
    if (comTotal && total !== null && total !== existente.valorTotal) {
      lista.push(
        `Total da compra: ${formatarReais(existente.valorTotal)} → ${formatarReais(total)}${escolhidos}`,
      )
    }
    if (!modoParcela && conta.valorTotal !== existente.valorTotal) {
      lista.push(
        `Valor: ${formatarReais(existente.valorTotal)} → ${formatarReais(conta.valorTotal)}`,
      )
    }
    if (dataMudou && original && existente) {
      if (dataPelaCompra) {
        if (faturaDaParcela !== original.mesFatura && original.mesFatura && faturaDaParcela) {
          lista.push(
            `Fatura: ${MESES[numeroDoMes(original.mesFatura) - 1]} → ${MESES[numeroDoMes(faturaDaParcela) - 1]}${escolhidos}`,
          )
        } else {
          lista.push(`Data da compra: ${diaEMes(existente.data)} → ${diaEMes(data)}${escolhidos}`)
        }
      } else {
        lista.push(`Vencimento: ${diaEMes(original.vencimento)} → ${diaEMes(data)}${escolhidos}`)
      }
    }
    // Tipo, parcelas e cartão mudam a série: daqui em diante ou em todos.
    const daquiOuTodos = ' (deste mês em diante ou em todos os meses)'
    if (conta.tipo !== existente.tipo) {
      lista.push(
        `Tipo: ${TIPOS_DE_CONTA[existente.tipo]} → ${TIPOS_DE_CONTA[conta.tipo]}${daquiOuTodos}`,
      )
    }
    if (conta.parcelas !== existente.parcelas && tipo === 'parcelada') {
      lista.push(`Parcelas: ${existente.parcelas} → ${conta.parcelas}${daquiOuTodos}`)
    }
    if (conta.cartaoId !== existente.cartaoId) {
      const nome = (id?: string) =>
        id ? (dados?.cartoes.find((c) => c.id === id)?.apelido ?? '—') : 'Sem cartão'
      lista.push(`Pagamento: ${nome(existente.cartaoId)} → ${nome(conta.cartaoId)}${daquiOuTodos}`)
    }
    if (conta.descricao !== existente.descricao) {
      lista.push(`Descrição: ${existente.descricao} → ${conta.descricao}${todos}`)
    }
    if (conta.categoriaId !== existente.categoriaId) {
      const nome = (id?: string) => dados?.categorias.find((c) => c.id === id)?.nome ?? '—'
      lista.push(`Categoria: ${nome(existente.categoriaId)} → ${nome(conta.categoriaId)}${todos}`)
    }
    if (conta.dono !== existente.dono) {
      const nome = (d: Dono) => opcoesDono.find((o) => o.valor === d)?.rotulo ?? d
      lista.push(`De quem é: ${nome(existente.dono)} → ${nome(conta.dono)}${todos}`)
    }
    if (conta.emprestadoPara !== existente.emprestadoPara) {
      lista.push(`Emprestado para: mudou${todos}`)
    }
    return lista
  }

  const rotuloDoValor = !modoParcela
    ? 'Valor'
    : existente?.tipo === 'assinatura'
      ? 'Valor deste mês'
      : `Valor da parcela ${indice} de ${existente?.parcelas ?? ''}`
  const rotuloDaData = modoParcela
    ? dataPelaCompra
      ? 'Data da compra'
      : 'Vencimento'
    : comCartao
      ? 'Data da compra'
      : 'Vencimento'

  return {
    titulo: existente ? 'Editar conta' : 'Nova conta',
    naoEncontrada,
    voltar,
    rotuloDoValor,
    valor,
    setValor,
    comTotal,
    total,
    setTotal,
    tipo,
    setTipo,
    descricao,
    setDescricao,
    parcelasTexto,
    setParcelasTexto,
    textoParcelas,
    jaPagasTexto,
    setJaPagasTexto,
    textoJaPaguei,
    dono,
    setDono,
    opcoesDono,
    categoriaId,
    escolherCategoria(v: string) {
      if (v === MAIS) setTodasCategorias(true)
      else setCategoriaId(v)
    },
    opcoesCategoria,
    cartaoId,
    setCartaoId,
    opcoesPagamento,
    rotuloDaData,
    data,
    setData: setDataEscolhida,
    explicacao,
    emprestadoPara,
    setEmprestadoPara,
    salvando: salvar.ocupado,
    erro: faltando ?? salvar.erro,
    tocarSalvar,
    perguntando,
    mudancas: perguntando ? mudancas() : [],
    // Mudou tipo, parcelas ou cartão: "Só este mês" não faz sentido.
    escopos: (mudouAEstrutura
      ? ['proximos', 'todos']
      : ['este', 'proximos', 'todos']) as EscopoEdicao[],
    escolherEscopo,
    cancelarEscopo: () => setPerguntando(false),
  }
}
