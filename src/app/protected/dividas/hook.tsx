import { useCallback, useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { compararDatas, mesDe } from '@/shared/domain/contas/datas'
import { contasPorPessoa, type ContaPessoa } from '@/shared/domain/contas/pessoas'
import type {
  Cartao,
  Centavos,
  Conta,
  DadosContas,
  Data,
  Mes,
  MovimentoDivida,
} from '@/shared/domain/contas/types'
import { useAcao, type ResultadoAcao } from '@/shared/hooks/use-acao'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import { usePessoasDoCasal } from '@/shared/hooks/use-pessoas-do-casal'
import { useSession } from '@/shared/hooks/use-session'
import { hojeLocal } from '@/shared/utils/hoje-local'
import { nomeDaPessoa } from '../contas/textos'

// Peças comuns das telas de dívidas: a chave de uma conta por pessoa na URL,
// os nomes de quem deve e para quem, e os dados da "dívida por dentro".

export type ChaveDivida = Pick<ContaPessoa, 'pessoaId' | 'sentido' | 'credor'>

/** `${pessoaId}:${sentido}:${credor}`, já codificada para a URL. */
export function chaveDaDivida(conta: ChaveDivida): string {
  return encodeURIComponent(`${conta.pessoaId}:${conta.sentido}:${conta.credor}`)
}

// Lê a chave (já decodificada pelo router) separando pelo sentido
// (":devemos:" ou ":devem:"), e não pelos ":" soltos: o que vem antes é a
// pessoa, o que vem depois é o credor.
export function lerChave(chave: string | undefined): ChaveDivida | null {
  if (!chave) return null
  for (const sentido of ['devemos', 'devem'] as const) {
    const separador = `:${sentido}:`
    const posicao = chave.indexOf(separador)
    if (posicao <= 0) continue
    const credor = chave.slice(posicao + separador.length)
    if (!credor) continue
    return { pessoaId: chave.slice(0, posicao), sentido, credor }
  }
  return null
}

export function mesmaConta(a: ChaveDivida, b: ChaveDivida): boolean {
  return a.pessoaId === b.pessoaId && a.sentido === b.sentido && a.credor === b.credor
}

// Pessoa do casal (e-mail) e não uma `Pessoa` de fora cadastrada.
export function ehDoCasal(dados: DadosContas, pessoaId: string): boolean {
  return !dados.pessoas.some((p) => p.id === pessoaId)
}

/** Nome de qualquer pessoa de uma dívida: de fora (cadastro) ou do casal. */
export function useNomeDaPessoa(): (pessoaId: string) => string {
  const { dados } = useContas()
  const { user } = useSession()
  const casal = usePessoasDoCasal(dados)
  return useCallback(
    (pessoaId: string) =>
      dados?.pessoas.find((p) => p.id === pessoaId)?.nome ??
      casal.find((p) => p.email === pessoaId)?.nome ??
      nomeDaPessoa(pessoaId, user),
    [dados, casal, user],
  )
}

/** Último abatimento (devolução) ativo da conta, se houver. */
export function ultimoAbatimento(conta: ContaPessoa): MovimentoDivida | undefined {
  return conta.movimentos
    .filter((m) => m.tipo === 'abatimento')
    .sort((a, b) => compararDatas(b.data, a.data))[0]
}

/** Percentual já pago do que foi devido (0–100). */
export function percentualPago(conta: ContaPessoa): number {
  if (conta.devido <= 0) return 0
  return Math.min(100, Math.max(0, Math.round(((conta.devido - conta.total) / conta.devido) * 100)))
}

// Uma linha do histórico: empréstimos (aumentos) e abatimentos/devoluções,
// mais recentes primeiro.
export function historicoDaConta(conta: ContaPessoa): MovimentoDivida[] {
  return [...conta.movimentos].sort(
    (a, b) => compararDatas(b.data, a.data) || b.criadoEm.localeCompare(a.criadoEm),
  )
}

export type CompraEmprestada = {
  conta: Conta
  cartao: Cartao | undefined
  /** Item da compra para mostrar: o do mês, senão o próximo em aberto. */
  item: ContaPessoa['itensComData'][number] | undefined
}

// Compras "Emprestado para" desta conta por pessoa (mesmo credor: o dono do
// cartão, ou o dono da compra sem cartão).
export function comprasEmprestadas(
  dados: DadosContas,
  conta: ContaPessoa,
  mes: Mes,
): CompraEmprestada[] {
  return dados.contas
    .filter((c) => !c.apagadoEm && c.emprestadoPara === conta.pessoaId)
    .map((c) => {
      const cartao = c.cartaoId ? dados.cartoes.find((k) => k.id === c.cartaoId) : undefined
      return { conta: c, cartao }
    })
    .filter(({ conta: c, cartao }) => (cartao?.dono ?? c.dono) === conta.credor)
    .map(({ conta: c, cartao }) => {
      const itens = conta.itensComData.filter((i) => i.contaId === c.id)
      const item =
        itens.find((i) => i.mesCompetencia === mes) ??
        itens.find((i) => i.valor - i.pago > 0) ??
        itens[itens.length - 1]
      return { conta: c, cartao, item }
    })
}

// Como fica a conta depois de um abatimento com a `alocacao` dada: roda o
// próprio domínio (`contasPorPessoa`) com o abatimento simulado.
export function totalDepoisDoAbatimento(
  dados: DadosContas,
  conta: ContaPessoa,
  valor: Centavos,
  data: Data,
  alocacao: MovimentoDivida['alocacao'],
  hoje: Data,
): Centavos {
  const simulado: MovimentoDivida = {
    id: 'simulacao-do-abatimento',
    criadoEm: hoje,
    criadoPor: conta.credor,
    pessoaId: conta.pessoaId,
    sentido: conta.sentido,
    credor: conta.credor,
    tipo: 'abatimento',
    valor,
    data,
    descricao: '',
    alocacao,
  }
  const depois = contasPorPessoa(
    { ...dados, movimentosDivida: [...dados.movimentosDivida, simulado] },
    mesDe(data),
    hoje,
  ).find((c) => mesmaConta(c, conta))
  return depois?.total ?? 0
}

type UseDividaPage = {
  hoje: Data
  mes: Mes
  chave: string
  dados: DadosContas
  /** `null` quando a chave não bate com nenhuma conta. */
  conta: ContaPessoa | null
  nome: string
  credorNome: string
  doCasal: boolean
  aumentar: ResultadoAcao<[valor: Centavos, descricao: string, data: Data]>
}

// Dívida por dentro (e a pessoa que deve): a conta por pessoa da chave na
// URL, no mês de hoje, com os nomes prontos e a ação "Aumentar dívida".
export function useDividaPage(): UseDividaPage {
  useCena('topo')

  const { chave: chaveDaUrl } = useParams()
  const { dados: dadosOuNulo, acoes } = useContas()
  // `EstadoDasContas` só mostra a tela com os dados prontos.
  const dados = dadosOuNulo as DadosContas
  const nomeDe = useNomeDaPessoa()
  const hoje = hojeLocal()
  const mes = mesDe(hoje)
  const qual = useMemo(() => lerChave(chaveDaUrl), [chaveDaUrl])

  const conta = useMemo(() => {
    if (!qual) return null
    return contasPorPessoa(dados, mes, hoje).find((c) => mesmaConta(c, qual)) ?? null
  }, [dados, mes, hoje, qual])

  const aumentar = useAcao(async (valor: Centavos, descricao: string, data: Data) => {
    if (!qual) return
    await acoes.salvarMovimentoDivida({
      pessoaId: qual.pessoaId,
      sentido: qual.sentido,
      credor: qual.credor,
      tipo: 'emprestimo',
      valor,
      data,
      descricao,
    })
  })

  return {
    hoje,
    mes,
    chave: qual ? chaveDaDivida(qual) : '',
    dados,
    conta,
    nome: qual ? nomeDe(qual.pessoaId) : '',
    credorNome: qual ? nomeDe(qual.credor) : '',
    doCasal: qual ? ehDoCasal(dados, qual.pessoaId) : false,
    aumentar,
  }
}
