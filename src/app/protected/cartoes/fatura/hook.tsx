import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { situacaoDaFatura, type SituacaoDaFatura } from '@/app/protected/cartoes/hook'
import { dataCurta, nomeDoMes } from '@/app/protected/cartoes/formatos'
import { nomeDeQuem, usePessoasDoCasal } from '@/shared/hooks/use-pessoas-do-casal'
import { mesDe, somarMeses } from '@/shared/domain/contas/datas'
import {
  faturaDoMes,
  limiteDoCartao,
  validarAjuste,
  validarPagamentoFatura,
  type FaturaDoMes,
  type ItemFatura,
  type LimiteDoCartao,
} from '@/shared/domain/contas/faturas'
import type { Cartao, Centavos, DadosContas, Data, Mes } from '@/shared/domain/contas/types'
import { useAcao, type ResultadoAcao } from '@/shared/hooks/use-acao'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import { hojeLocal } from '@/shared/utils/hoje-local'

export type LinhaDaFatura = {
  chave: string
  nome: string
  detalhe: string
  etiquetas: string[]
  valor: Centavos
  estorno: boolean
}

export type LinhaDeValor = { chave: string; rotulo: string; valor: Centavos }

export type AcaoDaFatura = 'pagar' | 'ajustar' | null

export type FaturaCarregada = {
  cartao: Cartao
  fatura: FaturaDoMes
  limite: LimiteDoCartao
  situacao: SituacaoDaFatura
  itens: LinhaDaFatura[]
  porPessoa: LinhaDeValor[]
  emprestado: { total: Centavos; porPessoa: LinhaDeValor[] }
}

type UseFaturaPage = {
  mes: Mes
  tituloDoMes: string
  carregada: FaturaCarregada | null
  acao: AcaoDaFatura
  hoje: Data
  voltar(): void
  editarCartao(): void
  mesAnterior(): void
  mesSeguinte(): void
  abrirAcao(acao: 'pagar' | 'ajustar'): void
  fecharAcao(): void
  pagar: ResultadoAcao<[Centavos, Data]>
  ajustar: ResultadoAcao<[Centavos, 'outros' | 'juros']>
  desmarcar: ResultadoAcao<[]>
  arquivar: ResultadoAcao<[]>
}

const MES_VALIDO = /^\d{4}-(0[1-9]|1[0-2])$/

function nomeDaCategoria(dados: DadosContas, id: string): string | undefined {
  return dados.categorias.find((c) => c.id === id)?.nome
}

function detalheDoItem(dados: DadosContas, item: ItemFatura): string {
  const { conta } = item
  const categoria = nomeDaCategoria(dados, conta.categoriaId)
  let inicio: string
  if (item.tipoItem === 'ajuste') inicio = 'ajuste da fatura'
  else if (conta.tipo === 'assinatura') inicio = 'assinatura'
  else if (item.total !== null && item.total > 1) inicio = `parcela ${item.indice} de ${item.total}`
  else inicio = dataCurta(conta.data)
  return categoria ? `${inicio} · ${categoria}` : inicio
}

// Pessoas do casal primeiro (pelo nome), junto$ por último.
function ordenarPorDono(
  porDono: Record<string, Centavos>,
  nomeDe: (id: string) => string,
): LinhaDeValor[] {
  return Object.entries(porDono)
    .map(([dono, valor]) => ({ chave: dono, rotulo: nomeDe(dono), valor }))
    .sort((a, b) => {
      if (a.chave === 'junto') return 1
      if (b.chave === 'junto') return -1
      return a.rotulo.localeCompare(b.rotulo, 'pt-BR')
    })
}

function carregar(
  dados: DadosContas,
  cartao: Cartao,
  mes: Mes,
  hoje: Data,
  nomeDe: (id: string) => string,
): FaturaCarregada {
  const fatura = faturaDoMes(dados, cartao.id, mes, hoje)
  const limite = limiteDoCartao(dados, cartao.id, hoje)

  const itens = fatura.itens.map((item) => ({
    chave: `${item.contaId}:${item.indice}`,
    nome: item.conta.descricao,
    detalhe: detalheDoItem(dados, item),
    etiquetas: [
      nomeDe(item.conta.dono),
      ...(item.conta.emprestadoPara
        ? [`Emprestado para ${nomeDe(item.conta.emprestadoPara)}`]
        : []),
    ],
    valor: item.valor,
    estorno: item.tipoItem === 'estorno',
  }))

  const porPessoa = [
    ...ordenarPorDono(fatura.porDono, nomeDe),
    ...Object.entries(fatura.porEmprestimo).map(([pessoa, valor]) => ({
      chave: `emprestado:${pessoa}`,
      rotulo: `Emprestado para ${nomeDe(pessoa)}`,
      valor,
    })),
  ]

  const emprestadoPorPessoa = Object.entries(limite.emprestadoPorPessoa)
    .filter(([, valor]) => valor !== 0)
    .map(([pessoa, valor]) => ({ chave: pessoa, rotulo: nomeDe(pessoa), valor }))

  return {
    cartao,
    fatura,
    limite,
    situacao: situacaoDaFatura(fatura),
    itens,
    porPessoa,
    emprestado: {
      total: emprestadoPorPessoa.reduce((soma, p) => soma + p.valor, 0),
      porPessoa: emprestadoPorPessoa,
    },
  }
}

export function useFaturaPage(): UseFaturaPage {
  useCena('topo')
  const { dados, acoes } = useContas()
  const navigate = useNavigate()
  const pessoasDoCasal = usePessoasDoCasal(dados)
  const nomeDe = (id: string) => nomeDeQuem(id, pessoasDoCasal, dados ?? null)
  const params = useParams<{ cartaoId: string; mes: string }>()
  const [busca, setBusca] = useSearchParams()
  const location = useLocation()

  const hoje = hojeLocal()
  const mes = params.mes && MES_VALIDO.test(params.mes) ? params.mes : mesDe(hoje)
  const cartaoId = params.cartaoId ?? ''
  const cartao = dados?.cartoes.find((c) => c.id === cartaoId && !c.apagadoEm)
  const carregada = dados && cartao ? carregar(dados, cartao, mes, hoje, nomeDe) : null

  const paga = carregada?.fatura.status === 'paga'
  const pedida = busca.get('acao')
  // Fatura paga não ajusta nem paga; fatura sem nada a pagar não paga.
  const podePagar = !!carregada && !paga && carregada.fatura.total > 0
  const acao: AcaoDaFatura =
    pedida === 'pagar' && podePagar
      ? 'pagar'
      : pedida === 'ajustar' && carregada && !paga
        ? 'ajustar'
        : null

  const irPara = (m: Mes) => navigate(`/cartoes/${cartaoId}/${m}`, { replace: true })

  // Fechar "Ajustar valor"/"Pagar fatura" volta no histórico (abrir empilhou
  // `?acao=`), sem deixar entrada repetida da fatura. Aberta direto pelo
  // link (sem nada antes no histórico), só tira o `?acao=`.
  const fecharAcao = () => {
    if (location.key === 'default') setBusca({}, { replace: true })
    else navigate(-1)
  }

  const pagar = useAcao(async (valor: Centavos, data: Data) => {
    if (!carregada) return
    const validacao = validarPagamentoFatura(carregada.fatura.total, valor)
    if (!validacao.ok) throw new Error(validacao.mensagem)
    await acoes.pagarFatura(cartaoId, mes, valor, data)
    fecharAcao()
  })

  const ajustar = useAcao(async (valorBanco: Centavos, tipo: 'outros' | 'juros') => {
    if (!carregada) return
    const validacao = validarAjuste(carregada.fatura.somaLancada, valorBanco)
    if (!validacao.ok) throw new Error(validacao.mensagem)
    await acoes.ajustarFatura(cartaoId, mes, valorBanco, tipo)
    fecharAcao()
  })

  const desmarcar = useAcao(async () => {
    const pagamento = carregada?.fatura.pagamento
    if (pagamento) await acoes.desmarcarPagamento(pagamento.id)
  })

  const arquivar = useAcao(async () => {
    if (!cartao) return
    // Campo vazio limpa a célula: desarquiva.
    await acoes.salvarCartao({ ...cartao, arquivadoEm: cartao.arquivadoEm ? undefined : hoje })
  })

  return {
    mes,
    tituloDoMes: `Fatura de ${nomeDoMes(mes)}`,
    carregada,
    acao,
    hoje,
    voltar: () => navigate('/cartoes'),
    editarCartao: () => navigate(`/lancar/cartao?editar=${encodeURIComponent(cartaoId)}`),
    mesAnterior: () => irPara(somarMeses(mes, -1)),
    mesSeguinte: () => irPara(somarMeses(mes, 1)),
    abrirAcao: (nova) => setBusca({ acao: nova }),
    fecharAcao,
    pagar,
    ajustar,
    desmarcar,
    arquivar,
  }
}
