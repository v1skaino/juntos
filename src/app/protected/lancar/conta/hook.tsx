import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useVoltar } from '@/app/protected/lancar/campos'
import type { OpcaoPilula } from '@/shared/components/contas/pilulas'
import type { ParaSalvar } from '@/shared/domain/contas/comandos'
import { diaAjustado, mesDe, somarMeses } from '@/shared/domain/contas/datas'
import { dividirEmParcelas, formatarReais } from '@/shared/domain/contas/dinheiro'
import type { EscopoEdicao } from '@/shared/domain/contas/editar-regra'
import {
  datasDaFatura,
  faturaDaCompra,
  faturaSeguinte,
} from '@/shared/domain/contas/fatura-calendario'
import { posicaoDaParcela } from '@/shared/domain/contas/ocorrencias'
import type { Cartao, Centavos, Conta, Data, Dono, Mes } from '@/shared/domain/contas/types'
import { validarConta } from '@/shared/domain/contas/validacoes'
import { useAcao } from '@/shared/hooks/use-acao'
import { useCasal } from '@/shared/hooks/use-casal'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import { useSession } from '@/shared/hooks/use-session'
import { hojeLocal } from '@/shared/utils/hoje-local'

export type TipoConta = Conta['tipo']

const SEM_CARTAO = ''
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
  if (conta.tipo === 'assinatura') {
    return `Repete todo mês, no dia ${Number(conta.data.slice(8, 10))}.`
  }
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

export function useLancarContaPage() {
  useCena('topo')

  const { dados, acoes } = useContas()
  const { user } = useSession()
  const casal = useCasal()
  const [params] = useSearchParams()
  const voltar = useVoltar('/contas')
  const hoje = hojeLocal()

  const editarId = params.get('editar')
  const indice = Math.max(1, Number(params.get('indice')) || 1)
  const existente = editarId ? dados?.contas.find((c) => c.id === editarId && ativo(c)) : undefined
  const naoEncontrada = editarId !== null && !existente

  const [valor, setValor] = useState<Centavos | null>(existente?.valorTotal ?? null)
  const [tipo, setTipo] = useState<TipoConta>(existente?.tipo ?? 'avista')
  const [descricao, setDescricao] = useState(existente?.descricao ?? '')
  const [parcelasTexto, setParcelasTexto] = useState(
    existente?.tipo === 'parcelada' ? String(existente.parcelas) : '2',
  )
  const [jaPagasTexto, setJaPagasTexto] = useState(String(existente?.jaPagas ?? 0))
  const [dono, setDono] = useState<Dono>(existente?.dono ?? user?.email ?? 'junto')
  const [categoriaId, setCategoriaId] = useState<string | null>(existente?.categoriaId ?? null)
  const [todasCategorias, setTodasCategorias] = useState(false)
  const [cartaoId, setCartaoId] = useState<string>(existente?.cartaoId ?? SEM_CARTAO)
  const [dataEscolhida, setDataEscolhida] = useState<Data | null>(existente?.data ?? null)
  const [emprestadoPara, setEmprestadoPara] = useState<string | null>(
    existente?.emprestadoPara ?? null,
  )
  const [faltando, setFaltando] = useState<string | null>(null)
  const [perguntando, setPerguntando] = useState(false)

  const cartoesAtivos = (dados?.cartoes ?? []).filter(
    (c) => ativo(c) && (!c.arquivadoEm || c.id === existente?.cartaoId),
  )
  const cartao = cartoesAtivos.find((c) => c.id === cartaoId)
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
    ...cartoesAtivos.map((c) => ({ valor: c.id, rotulo: c.apelido })),
  ]

  const parcelas = inteiro(parcelasTexto)
  const jaPagas = inteiro(jaPagasTexto)

  const textoParcelas = (() => {
    if (valor === null || valor <= 0 || !Number.isInteger(parcelas) || parcelas < 1) return null
    const valores = dividirEmParcelas(valor, parcelas)
    const texto = `${parcelas}x de ${formatarReais(valores[parcelas - 1])}`
    return valores[0] === valores[parcelas - 1]
      ? texto
      : `${texto} (1ª de ${formatarReais(valores[0])})`
  })()
  const textoJaPaguei = `${Number.isInteger(jaPagas) ? jaPagas : 0} de ${
    Number.isInteger(parcelas) ? parcelas : 0
  }`

  // A conta como ficaria salva. Na edição, parte da conta existente (campos
  // que a tela não mostra continuam como estão).
  function montar(): ParaSalvar<Conta> {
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
    if (cartao) conta.cartaoId = cartao.id
    else delete conta.cartaoId
    if (emprestadoPara) conta.emprestadoPara = emprestadoPara
    else delete conta.emprestadoPara
    if (existente) {
      // Mudou o total ou o número de parcelas: os valores à mão de cada
      // parcela deixam de valer; mudou a data: o dia da série vem dela.
      if (conta.valorTotal !== existente.valorTotal || conta.parcelas !== existente.parcelas) {
        delete conta.valoresParcelas
      }
      if (conta.data !== existente.data) delete conta.dia
    }
    return conta
  }

  const rascunho = { ...montar(), id: existente?.id ?? 'rascunho' } as Conta
  const explicacao = explicar(rascunho, cartao, hoje)

  const salvar = useAcao(
    async (conta: ParaSalvar<Conta>, escopo?: EscopoEdicao, indiceDaParcela?: number) => {
      validarConta(conta)
      if (escopo) await acoes.salvarConta(conta, escopo, indiceDaParcela)
      else await acoes.salvarConta(conta)
    },
  )

  function oQueFalta(): string | null {
    if (valor === null || valor === 0) return 'Preencha o valor.'
    if (descricao.trim() === '') return 'Preencha a descrição.'
    if (!categoriaId) return 'Escolha uma categoria.'
    return null
  }

  async function tocarSalvar() {
    const falta = oQueFalta()
    setFaltando(falta)
    salvar.limpar()
    if (falta) return
    if (existente && existente.tipo !== 'avista') {
      setPerguntando(true)
      return
    }
    if (await salvar.executar(montar())) voltar()
  }

  async function escolherEscopo(escopo: EscopoEdicao) {
    setPerguntando(false)
    if (await salvar.executar(montar(), escopo, indice)) voltar()
  }

  function mudancas(): string[] {
    if (!existente) return []
    const lista: string[] = []
    const conta = montar()
    if (conta.descricao !== existente.descricao) {
      lista.push(`Descrição: ${existente.descricao} → ${conta.descricao}`)
    }
    if (conta.valorTotal !== existente.valorTotal) {
      lista.push(
        `Valor: ${formatarReais(existente.valorTotal)} → ${formatarReais(conta.valorTotal)}`,
      )
    }
    if (conta.data !== existente.data) {
      lista.push(`Data: ${diaEMes(existente.data)} → ${diaEMes(conta.data)}`)
    }
    if (conta.categoriaId !== existente.categoriaId) {
      const nome = (id: string) => dados?.categorias.find((c) => c.id === id)?.nome ?? '—'
      lista.push(`Categoria: ${nome(existente.categoriaId)} → ${nome(conta.categoriaId)}`)
    }
    if (conta.dono !== existente.dono) {
      const nome = (d: Dono) => opcoesDono.find((o) => o.valor === d)?.rotulo ?? d
      lista.push(`De quem é: ${nome(existente.dono)} → ${nome(conta.dono)}`)
    }
    if (conta.cartaoId !== existente.cartaoId) {
      const nome = (id?: string) =>
        id ? (dados?.cartoes.find((c) => c.id === id)?.apelido ?? '—') : 'Sem cartão'
      lista.push(`Pagamento: ${nome(existente.cartaoId)} → ${nome(conta.cartaoId)}`)
    }
    if (conta.parcelas !== existente.parcelas && tipo === 'parcelada') {
      lista.push(`Parcelas: ${existente.parcelas} → ${conta.parcelas}`)
    }
    return lista
  }

  return {
    titulo: existente ? 'Editar conta' : 'Nova conta',
    naoEncontrada,
    voltar,
    valor,
    setValor,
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
    comCartao: cartao !== undefined,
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
    escolherEscopo,
    cancelarEscopo: () => setPerguntando(false),
  }
}
