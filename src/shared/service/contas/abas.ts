import type { DadosContas } from '@/shared/domain/contas/types'

// Metadados de cada aba da planilha v2: uma por coleção de `DadosContas`.
// `nome` é o título da aba (pt-BR, legível) e `colunas` é a ordem exata das
// colunas (primeira coluna `id`, exceto em `config`, que é uma linha única
// de configurações e não um `Registro`); campos aninhados (objetos/arrays)
// viram uma única coluna em JSON (ver `linhas.ts`).
export type AbaDefinicao = {
  nome: string
  colunas: string[]
}

export const ABAS: Record<keyof DadosContas, AbaDefinicao> = {
  config: {
    nome: 'Configurações',
    colunas: ['saldoInicial', 'dataInicio'],
  },
  pessoas: {
    nome: 'Pessoas',
    colunas: ['id', 'nome', 'arquivadaEm', 'criadoEm', 'criadoPor', 'apagadoEm'],
  },
  categorias: {
    nome: 'Categorias',
    colunas: ['id', 'nome', 'tipo', 'escondida', 'fixa', 'criadoEm', 'criadoPor', 'apagadoEm'],
  },
  cartoes: {
    nome: 'Cartões',
    colunas: [
      'id',
      'apelido',
      'cor',
      'final4',
      'dono',
      'diaFechamento',
      'diaVencimento',
      'limite',
      'arquivadoEm',
      'criadoEm',
      'criadoPor',
      'apagadoEm',
    ],
  },
  contas: {
    nome: 'Contas',
    colunas: [
      'id',
      'descricao',
      'tipo',
      'valorTotal',
      'parcelas',
      'valoresParcelas',
      'jaPagas',
      'data',
      'cartaoId',
      'dono',
      'categoriaId',
      'emprestadoPara',
      'ateMes',
      'origemId',
      'empresaId',
      'ehAjuste',
      'criadoEm',
      'criadoPor',
      'apagadoEm',
    ],
  },
  excecoes: {
    nome: 'Exceções de parcela',
    colunas: [
      'id',
      'contaId',
      'indice',
      'valor',
      'vencimento',
      'mesFatura',
      'removida',
      'criadoEm',
      'criadoPor',
      'apagadoEm',
    ],
  },
  pagamentos: {
    nome: 'Pagamentos',
    colunas: [
      'id',
      'alvo',
      'valor',
      'data',
      'quem',
      'viaCartaoContaId',
      'jurosMarcados',
      'criadoEm',
      'criadoPor',
      'apagadoEm',
    ],
  },
  ajustesFatura: {
    nome: 'Ajustes de fatura',
    colunas: ['id', 'cartaoId', 'mes', 'valorBanco', 'tipo', 'criadoEm', 'criadoPor', 'apagadoEm'],
  },
  entradas: {
    nome: 'Entradas',
    colunas: [
      'id',
      'descricao',
      'valor',
      'data',
      'dono',
      'categoriaId',
      'empresaId',
      'numeroNota',
      'recebimentoId',
      'mesRecebimento',
      'criadoEm',
      'criadoPor',
      'apagadoEm',
    ],
  },
  recebimentos: {
    nome: 'Recebimentos fixos',
    colunas: [
      'id',
      'descricao',
      'valor',
      'dia',
      'dono',
      'categoriaId',
      'empresaId',
      'desdeMes',
      'pausadoDesde',
      'encerradoDesde',
      'criadoEm',
      'criadoPor',
      'apagadoEm',
    ],
  },
  movimentosDivida: {
    nome: 'Dívidas',
    colunas: [
      'id',
      'pessoaId',
      'sentido',
      'tipo',
      'valor',
      'data',
      'descricao',
      'credor',
      'parcelas',
      'primeiroVencimento',
      'alocacao',
      'criadoEm',
      'criadoPor',
      'apagadoEm',
    ],
  },
  empresas: {
    nome: 'Empresas',
    colunas: [
      'id',
      'nome',
      'dono',
      'cnpj',
      'dasValor',
      'dasDia',
      'dasDesde',
      'limiteAnual',
      'criadoEm',
      'criadoPor',
      'apagadoEm',
    ],
  },
  entregasDasn: {
    nome: 'Entregas DASN',
    colunas: ['id', 'empresaId', 'ano', 'entregueEm', 'criadoEm', 'criadoPor', 'apagadoEm'],
  },
  preferencias: {
    nome: 'Preferências',
    colunas: ['id', 'email', 'tema', 'criadoEm', 'criadoPor', 'apagadoEm'],
  },
}

// Ordem fixa das abas (usada para o `batchGet` de `lerTudo` e para criar as
// que faltam na migração).
export const CHAVES_ABAS = Object.keys(ABAS) as (keyof DadosContas)[]
