import type { DadosContas } from '@/shared/domain/contas/types'

// Tipo de cada coluna, usado para serializar/desserializar nos dois
// sentidos (ver `linhas.ts`): `texto` e `data` gravam/leem sempre como
// string (nunca interpretam `{`, `[`, `TRUE` etc.), `numero`/`centavos`
// gravam/leem como `number` (centavos exige inteiro), `bool` só nas colunas
// aqui declaradas (grava `'TRUE'`/`'FALSE'`), `json` só em `alvo`,
// `alocacao`, `valoresParcelas`, `historicoDas`, `pausas` e `valoresPorMes` (objetos/arrays
// aninhados).
export type TipoColuna = 'texto' | 'numero' | 'centavos' | 'bool' | 'json' | 'data'

export type ColunaDefinicao = {
  nome: string
  tipo: TipoColuna
}

// Metadados de cada aba da planilha v2: uma por coleção de `DadosContas`.
// `nome` é o título da aba (pt-BR, legível) e `colunas` é a ordem *padrão*
// (usada ao criar a aba do zero); a leitura/gravação de verdade segue o
// cabeçalho real da aba (ver `cabecalho.ts`), nunca a posição aqui.
export type AbaDefinicao = {
  nome: string
  colunas: ColunaDefinicao[]
}

function c(nome: string, tipo: TipoColuna): ColunaDefinicao {
  return { nome, tipo }
}

export const ABAS: Record<keyof DadosContas, AbaDefinicao> = {
  config: {
    nome: 'Configurações',
    colunas: [c('saldoInicial', 'centavos'), c('dataInicio', 'data')],
  },
  pessoas: {
    nome: 'Pessoas',
    colunas: [
      c('id', 'texto'),
      c('nome', 'texto'),
      c('arquivadaEm', 'data'),
      c('criadoEm', 'data'),
      c('criadoPor', 'texto'),
      c('apagadoEm', 'data'),
    ],
  },
  categorias: {
    nome: 'Categorias',
    colunas: [
      c('id', 'texto'),
      c('nome', 'texto'),
      c('tipo', 'texto'),
      c('escondida', 'bool'),
      c('fixa', 'texto'),
      c('criadoEm', 'data'),
      c('criadoPor', 'texto'),
      c('apagadoEm', 'data'),
    ],
  },
  cartoes: {
    nome: 'Cartões',
    colunas: [
      c('id', 'texto'),
      c('apelido', 'texto'),
      c('cor', 'texto'),
      c('final4', 'texto'),
      c('dono', 'texto'),
      c('diaFechamento', 'numero'),
      c('diaVencimento', 'numero'),
      c('limite', 'centavos'),
      c('arquivadoEm', 'data'),
      c('criadoEm', 'data'),
      c('criadoPor', 'texto'),
      c('apagadoEm', 'data'),
    ],
  },
  contas: {
    nome: 'Contas',
    colunas: [
      c('id', 'texto'),
      c('descricao', 'texto'),
      c('tipo', 'texto'),
      c('valorTotal', 'centavos'),
      c('parcelas', 'numero'),
      c('valoresParcelas', 'json'),
      c('jaPagas', 'numero'),
      c('data', 'data'),
      c('dia', 'numero'),
      c('cartaoId', 'texto'),
      c('dono', 'texto'),
      c('categoriaId', 'texto'),
      c('emprestadoPara', 'texto'),
      c('ateMes', 'texto'),
      c('origemId', 'texto'),
      c('empresaId', 'texto'),
      c('ehAjuste', 'texto'),
      c('criadoEm', 'data'),
      c('criadoPor', 'texto'),
      c('apagadoEm', 'data'),
    ],
  },
  excecoes: {
    nome: 'Exceções de parcela',
    colunas: [
      c('id', 'texto'),
      c('contaId', 'texto'),
      c('indice', 'numero'),
      c('valor', 'centavos'),
      c('vencimento', 'data'),
      c('mesFatura', 'texto'),
      c('removida', 'bool'),
      c('criadoEm', 'data'),
      c('criadoPor', 'texto'),
      c('apagadoEm', 'data'),
    ],
  },
  pagamentos: {
    nome: 'Pagamentos',
    colunas: [
      c('id', 'texto'),
      c('alvo', 'json'),
      c('valor', 'centavos'),
      c('data', 'data'),
      c('quem', 'texto'),
      c('viaCartaoContaId', 'texto'),
      c('jurosMarcados', 'centavos'),
      c('criadoEm', 'data'),
      c('criadoPor', 'texto'),
      c('apagadoEm', 'data'),
    ],
  },
  ajustesFatura: {
    nome: 'Ajustes de fatura',
    colunas: [
      c('id', 'texto'),
      c('cartaoId', 'texto'),
      c('mes', 'texto'),
      c('valorBanco', 'centavos'),
      c('tipo', 'texto'),
      c('criadoEm', 'data'),
      c('criadoPor', 'texto'),
      c('apagadoEm', 'data'),
    ],
  },
  entradas: {
    nome: 'Entradas',
    colunas: [
      c('id', 'texto'),
      c('descricao', 'texto'),
      c('valor', 'centavos'),
      c('data', 'data'),
      c('dono', 'texto'),
      c('categoriaId', 'texto'),
      c('empresaId', 'texto'),
      c('numeroNota', 'texto'),
      c('recebimentoId', 'texto'),
      c('mesRecebimento', 'texto'),
      c('criadoEm', 'data'),
      c('criadoPor', 'texto'),
      c('apagadoEm', 'data'),
    ],
  },
  recebimentos: {
    nome: 'Recebimentos fixos',
    colunas: [
      c('id', 'texto'),
      c('descricao', 'texto'),
      c('valor', 'centavos'),
      c('dia', 'numero'),
      c('dono', 'texto'),
      c('categoriaId', 'texto'),
      c('empresaId', 'texto'),
      c('desdeMes', 'texto'),
      c('pausadoDesde', 'texto'),
      c('encerradoDesde', 'texto'),
      c('pausas', 'json'),
      c('valoresPorMes', 'json'),
      c('origemId', 'texto'),
      c('criadoEm', 'data'),
      c('criadoPor', 'texto'),
      c('apagadoEm', 'data'),
    ],
  },
  movimentosDivida: {
    nome: 'Dívidas',
    colunas: [
      c('id', 'texto'),
      c('pessoaId', 'texto'),
      c('sentido', 'texto'),
      c('tipo', 'texto'),
      c('valor', 'centavos'),
      c('data', 'data'),
      c('descricao', 'texto'),
      c('credor', 'texto'),
      c('parcelas', 'numero'),
      c('primeiroVencimento', 'data'),
      c('alocacao', 'json'),
      c('criadoEm', 'data'),
      c('criadoPor', 'texto'),
      c('apagadoEm', 'data'),
    ],
  },
  empresas: {
    nome: 'Empresas',
    colunas: [
      c('id', 'texto'),
      c('nome', 'texto'),
      c('dono', 'texto'),
      c('cnpj', 'texto'),
      c('dasValor', 'centavos'),
      c('dasDia', 'numero'),
      c('dasDesde', 'texto'),
      c('limiteAnual', 'centavos'),
      c('historicoDas', 'json'),
      c('criadoEm', 'data'),
      c('criadoPor', 'texto'),
      c('apagadoEm', 'data'),
    ],
  },
  entregasDasn: {
    nome: 'Entregas DASN',
    colunas: [
      c('id', 'texto'),
      c('empresaId', 'texto'),
      c('ano', 'numero'),
      c('entregueEm', 'data'),
      c('criadoEm', 'data'),
      c('criadoPor', 'texto'),
      c('apagadoEm', 'data'),
    ],
  },
  preferencias: {
    nome: 'Preferências',
    colunas: [
      c('id', 'texto'),
      c('email', 'texto'),
      c('tema', 'texto'),
      c('criadoEm', 'data'),
      c('criadoPor', 'texto'),
      c('apagadoEm', 'data'),
    ],
  },
}

// Ordem fixa das abas (usada para o `batchGet` de `lerTudo` e para criar as
// que faltam na migração).
export const CHAVES_ABAS = Object.keys(ABAS) as (keyof DadosContas)[]

export function nomesColunas(aba: AbaDefinicao): string[] {
  return aba.colunas.map((coluna) => coluna.nome)
}
