import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { mesDe } from '@/shared/domain/contas/datas'
import { formatarReais as formatar } from '@/shared/domain/contas/dinheiro'
import {
  faturaDoMes,
  limiteDoCartao,
  type FaturaDoMes,
  type LimiteDoCartao,
} from '@/shared/domain/contas/faturas'
import { contasPorPessoa } from '@/shared/domain/contas/pessoas'
import {
  resumoDoMes,
  type Critica,
  type ItemAtencao,
  type ResumoDoMes,
  type Visao,
} from '@/shared/domain/contas/resumo'
import type { Cartao, Centavos, DadosContas, Data, Mes } from '@/shared/domain/contas/types'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import { usePessoasDoCasal, type PessoaDoCasal } from '@/shared/hooks/use-pessoas-do-casal'
import { hojeLocal } from '@/shared/utils/hoje-local'

export type OpcaoVisao = { valor: Visao; rotulo: string }

export type CartaoDoResumo = {
  cartao: Cartao
  nome: string
  fatura: FaturaDoMes
  limite: LimiteDoCartao
  link: string
}

export type LinhaAtencao = {
  chave: string
  titulo: string
  detalhe: string
  /** Sem valor (ex.: DASN pendente). */
  valor?: Centavos
  /** Atrasado (vinho) ou só um lembrete (cor do tema). */
  atrasado: boolean
}

export type FatiaQuemGastou = { chave: string; nome: string; valor: Centavos; cor: string }

export type TotaisDivida = { esteMes: Centavos; total: Centavos; atrasado: Centavos }

export type DividasDoResumo = { vocesDevem: TotaisDivida; devemPraVoces: TotaisDivida }

export type CabecalhoDoResumo = {
  rotulo: string
  valor: Centavos
  sinal: boolean
  linhas: string[]
}

type UseResumoPage = {
  mes: Mes
  setMes(m: Mes): void
  visao: Visao
  setVisao(v: Visao): void
  opcoesVisao: OpcaoVisao[]
  resumo: ResumoDoMes
  cabecalho: CabecalhoDoResumo
  atencao: LinhaAtencao[]
  cartoes: CartaoDoResumo[]
  quemGastou: FatiaQuemGastou[]
  porCategoria: { categoriaId: string; nome: string; valor: Centavos }[]
  dividas: DividasDoResumo
  /** E-mails das pessoas do casal (quem está logado primeiro). */
  pessoas: string[]
  ano: string
  vazia: boolean
  lancarPrimeiraConta(): void
}

const CORES_DAS_PESSOAS = ['bg-forte', 'bg-onda-2']
const COR_JUNTO = 'bg-onda-3'
const COR_OUTROS = 'bg-texto-secundario'

function ativo(item: { apagadoEm?: string }): boolean {
  return !item.apagadoEm
}

function dia(data: Data): number {
  return Number(data.slice(8, 10))
}

// "dia 10" no mês de hoje; "10/11" fora dele.
function quando(data: Data, hoje: Data): string {
  if (mesDe(data) === mesDe(hoje)) return `dia ${dia(data)}`
  return `${data.slice(8, 10)}/${data.slice(5, 7)}`
}

function planilhaVazia(dados: DadosContas): boolean {
  return ![
    dados.contas,
    dados.entradas,
    dados.cartoes,
    dados.recebimentos,
    dados.movimentosDivida,
    dados.empresas,
  ].some((lista) => lista.some(ativo))
}

function nomeDe(dados: DadosContas, pessoas: PessoaDoCasal[], id: string): string {
  if (id === 'junto') return 'junto$'
  const deFora = dados.pessoas.find((p) => p.id === id)
  if (deFora) return deFora.nome
  const doCasal = pessoas.find((p) => p.email === id)
  if (doCasal) return doCasal.nome
  const local = id.split('@')[0] ?? id
  return local.charAt(0).toUpperCase() + local.slice(1)
}

function linhaDaAtencao(
  item: ItemAtencao,
  dados: DadosContas,
  pessoas: PessoaDoCasal[],
  hoje: Data,
): LinhaAtencao {
  const chave = `${item.tipo}:${item.id}`
  const [primeiro, segundo] = item.id.split(':')
  const nome = (id: string) => nomeDe(dados, pessoas, id)

  switch (item.tipo) {
    case 'conta-vencida': {
      const conta = dados.contas.find((c) => c.id === primeiro)
      return {
        chave,
        titulo: conta?.descricao ?? 'Conta',
        detalhe: `venceu ${quando(item.desde, hoje)}`,
        valor: item.valor,
        atrasado: true,
      }
    }
    case 'fatura-vencida':
    case 'fatura-a-vencer': {
      const cartao = dados.cartoes.find((c) => c.id === primeiro)
      const vencida = item.tipo === 'fatura-vencida'
      return {
        chave,
        titulo: cartao ? `Fatura ${cartao.apelido} de ${nome(cartao.dono)}` : 'Fatura',
        detalhe: `${vencida ? 'venceu' : 'vence'} ${quando(item.desde, hoje)}`,
        valor: item.valor,
        atrasado: vencida,
      }
    }
    case 'recebimento-atrasado': {
      const recebimento = dados.recebimentos.find((r) => r.id === primeiro)
      return {
        chave,
        titulo: recebimento?.descricao ?? 'Recebimento',
        detalhe: `a receber desde ${quando(item.desde, hoje)}`,
        valor: item.valor,
        atrasado: true,
      }
    }
    case 'devolucao-atrasada':
      return {
        chave,
        titulo: `${nome(primeiro)} deve pra ${nome(segundo)}`,
        detalhe: `devolução atrasada desde ${quando(item.desde, hoje)}`,
        valor: item.valor,
        atrasado: true,
      }
    case 'dasn-pendente': {
      const empresa = dados.empresas.find((e) => e.id === primeiro)
      return {
        chave,
        titulo: `DASN-SIMEI ${segundo}: entregue?`,
        detalhe: empresa?.nome ?? '',
        atrasado: false,
      }
    }
  }
}

function linhaDaCritica(critica: Critica, dados: DadosContas): LinhaAtencao {
  const titulo =
    critica.tipo === 'conta'
      ? (dados.contas.find((c) => c.id === critica.id)?.descricao ?? 'Conta')
      : (dados.categorias.find((c) => c.id === critica.id)?.nome ?? 'Categoria')
  return {
    chave: `critica:${critica.tipo}:${critica.id}`,
    titulo,
    detalhe: `${critica.percentual}% acima da média`,
    valor: critica.valor,
    atrasado: false,
  }
}

function situacaoDoCartaoNaVisao(cartao: Cartao, fatura: FaturaDoMes, visao: Visao): boolean {
  if (visao === 'casal') return true
  if (visao === 'junto') return (fatura.porDono.junto ?? 0) > 0
  return cartao.dono === visao
}

function somarDividas(lista: ReturnType<typeof contasPorPessoa>): TotaisDivida {
  return lista.reduce(
    (soma, c) => ({
      esteMes: soma.esteMes + c.esteMes,
      total: soma.total + c.total,
      atrasado: soma.atrasado + c.atrasado,
    }),
    { esteMes: 0, total: 0, atrasado: 0 },
  )
}

// Primeiras categorias do mês em texto ("Moradia, mercado, lazer").
function categoriasEmTexto(nomes: string[]): string {
  return nomes
    .slice(0, 3)
    .map((n, i) => (i === 0 ? n : n.toLowerCase()))
    .join(', ')
}

export function useResumoPage(): UseResumoPage {
  useCena('topo')

  const navigate = useNavigate()
  const { dados: dadosOuNulo } = useContas()
  // `EstadoDasContas` só mostra a tela com os dados prontos.
  const dados = dadosOuNulo as DadosContas
  const hoje = hojeLocal()
  const [mes, setMes] = useState<Mes>(() => mesDe(hoje))
  const [visao, setVisao] = useState<Visao>('casal')
  const pessoasDoCasal = usePessoasDoCasal(dados)

  const resumo = useMemo(() => resumoDoMes(dados, mes, visao, hoje), [dados, mes, visao, hoje])

  const cartoes = useMemo<CartaoDoResumo[]>(
    () =>
      dados.cartoes
        .filter((c) => ativo(c) && !c.arquivadoEm)
        .map((cartao) => ({
          cartao,
          nome: `${cartao.apelido} de ${nomeDe(dados, pessoasDoCasal, cartao.dono)}`,
          fatura: faturaDoMes(dados, cartao.id, mes, hoje),
          limite: limiteDoCartao(dados, cartao.id, hoje),
          link: `/cartoes/${cartao.id}/${mes}`,
        }))
        .filter(({ cartao, fatura }) => situacaoDoCartaoNaVisao(cartao, fatura, visao)),
    [dados, pessoasDoCasal, mes, hoje, visao],
  )

  const dividas = useMemo<DividasDoResumo>(() => {
    const naVisao = contasPorPessoa(dados, mes, hoje).filter(
      (c) => visao === 'casal' || c.credor === visao,
    )
    return {
      vocesDevem: somarDividas(naVisao.filter((c) => c.sentido === 'devemos')),
      devemPraVoces: somarDividas(naVisao.filter((c) => c.sentido === 'devem')),
    }
  }, [dados, mes, hoje, visao])

  const nomeDaCategoria = (id: string) =>
    dados.categorias.find((c) => c.id === id)?.nome ?? 'Sem categoria'

  const porCategoria = [...resumo.porCategoria]
    .sort((a, b) => b.valor - a.valor)
    .map((c) => ({ ...c, nome: nomeDaCategoria(c.categoriaId) }))

  const ordemDosDonos = [...pessoasDoCasal.map((p) => p.email), 'junto']
  const quemGastou: FatiaQuemGastou[] = Object.entries(resumo.quemGastou)
    .sort(([a], [b]) => {
      const ia = ordemDosDonos.indexOf(a)
      const ib = ordemDosDonos.indexOf(b)
      return (ia < 0 ? ordemDosDonos.length : ia) - (ib < 0 ? ordemDosDonos.length : ib)
    })
    .map(([dono, valor]) => {
      const indice = pessoasDoCasal.findIndex((p) => p.email === dono)
      return {
        chave: dono,
        nome: nomeDe(dados, pessoasDoCasal, dono),
        valor,
        cor: dono === 'junto' ? COR_JUNTO : (CORES_DAS_PESSOAS[indice] ?? COR_OUTROS),
      }
    })

  let cabecalho: CabecalhoDoResumo
  if (visao === 'casal') {
    cabecalho = {
      rotulo: 'Saldo do mês',
      valor: resumo.saldoMes,
      sinal: true,
      linhas: [`Entrou ${formatar(resumo.entrou)}`, `Saiu ${formatar(resumo.saiu)}`],
    }
  } else if (visao === 'junto') {
    cabecalho = {
      rotulo: 'Gastos do casal (junto$)',
      valor: resumo.saiu,
      sinal: false,
      linhas: porCategoria.length ? [categoriasEmTexto(porCategoria.map((c) => c.nome))] : [],
    }
  } else {
    cabecalho = {
      rotulo: `Do que entrou para ${nomeDe(dados, pessoasDoCasal, visao)}, sobrou`,
      valor: resumo.saldoMes,
      sinal: true,
      linhas: [`Entrou ${formatar(resumo.entrou)}`, `Gastou ${formatar(resumo.saiu)}`],
    }
  }

  const opcoesVisao: OpcaoVisao[] = [
    { valor: 'casal', rotulo: 'Casal' },
    ...pessoasDoCasal.map((p) => ({ valor: p.email, rotulo: p.nome })),
    { valor: 'junto', rotulo: 'junto$' },
  ]

  return {
    mes,
    setMes,
    visao,
    setVisao,
    opcoesVisao,
    resumo,
    cabecalho,
    atencao: [
      ...resumo.atencao.map((item) => linhaDaAtencao(item, dados, pessoasDoCasal, hoje)),
      ...resumo.criticas.map((critica) => linhaDaCritica(critica, dados)),
    ],
    cartoes,
    quemGastou,
    porCategoria,
    dividas,
    pessoas: pessoasDoCasal.map((p) => p.email),
    ano: mes.slice(0, 4),
    vazia: planilhaVazia(dados),
    lancarPrimeiraConta: () => navigate('/lancar/conta'),
  }
}
