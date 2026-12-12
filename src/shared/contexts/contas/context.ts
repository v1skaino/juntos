import { createContext } from 'react'
import type { EscopoEdicao } from '@/shared/domain/contas/editar-regra'
import type { Parcela } from '@/shared/domain/contas/ocorrencias'
import type {
  Cartao,
  Categoria,
  Centavos,
  Config,
  Conta,
  DadosContas,
  Data,
  Empresa,
  Entrada,
  Mes,
  MovimentoDivida,
  Pessoa,
  Recebimento,
  Registro,
  Tema,
} from '@/shared/domain/contas/types'

export type ContasStatus = 'loading' | 'ready' | 'error'

/** Item a salvar: sem `id` cria um novo; com `id` existente, atualiza. */
export type ParaSalvar<T extends Registro> = Omit<T, keyof Registro> & Partial<Registro>

export type EscolhaDevolucao = {
  semData: Centavos
  comData: { contaId: string; indice: number; valor: Centavos }[]
}

export type OpcoesPagarComCartao = {
  cartaoId: string
  vezes: number
  totalNoCartao: Centavos
  data: Data
}

/** Qual conta da pessoa recebe a devolução, quando ela tem mais de uma. */
export type ContaDaDevolucao = {
  sentido?: MovimentoDivida['sentido']
  credor?: string
}

export type AcoesContas = {
  salvarCartao(cartao: ParaSalvar<Cartao>): Promise<Cartao>
  salvarConta(conta: ParaSalvar<Conta>, escopo?: EscopoEdicao, indice?: number): Promise<void>
  apagarConta(id: string, escopo?: EscopoEdicao, indice?: number): Promise<void>
  pagarParcela(parcela: Parcela, valor: Centavos, data: Data): Promise<void>
  pagarFatura(cartaoId: string, mes: Mes, valor: Centavos, data: Data): Promise<void>
  ajustarFatura(
    cartaoId: string,
    mes: Mes,
    valorBanco: Centavos,
    tipo: 'outros' | 'juros',
  ): Promise<void>
  pagarComCartao(parcela: Parcela, opcoes: OpcoesPagarComCartao): Promise<void>
  desmarcarPagamento(id: string): Promise<void>
  salvarEntrada(entrada: ParaSalvar<Entrada>): Promise<Entrada>
  salvarRecebimento(recebimento: ParaSalvar<Recebimento>): Promise<Recebimento>
  receber(recebimentoId: string, mes: Mes, valor: Centavos, data: Data): Promise<void>
  salvarMovimentoDivida(movimento: ParaSalvar<MovimentoDivida>): Promise<MovimentoDivida>
  devolucao(
    pessoaId: string,
    valor: Centavos,
    data: Data,
    escolha?: EscolhaDevolucao,
    conta?: ContaDaDevolucao,
  ): Promise<void>
  salvarPessoa(pessoa: ParaSalvar<Pessoa>): Promise<Pessoa>
  salvarCategoria(categoria: ParaSalvar<Categoria>): Promise<Categoria>
  salvarEmpresa(empresa: ParaSalvar<Empresa>): Promise<Empresa>
  marcarDasn(empresaId: string, ano: number, data: Data): Promise<void>
  salvarConfig(config: Config): Promise<void>
  salvarTema(tema: Tema): Promise<void>
}

export type ContasContextValue = {
  status: ContasStatus
  dados: DadosContas | null
  error: string | null
  recarregar(): Promise<void>
  acoes: AcoesContas
  /** Desfaz a última exclusão, se ela foi feita há no máximo ~10 s. */
  desfazer(): Promise<void>
}

// Separado de `contas-provider.tsx` só para esse arquivo não exportar nada
// além do componente (evita o aviso do `react-refresh/only-export-components`).
export const ContasContext = createContext<ContasContextValue | null>(null)
