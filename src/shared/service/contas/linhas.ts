import type { ColunaDefinicao, TipoColuna } from '@/shared/service/contas/abas'

// Conversão objeto ⇄ linha da planilha, mapeando pelo **cabeçalho real** da
// aba (`header`, a 1ª linha lida/gravada na planilha) e não pela posição em
// `colunas` — uma coluna nova pode ter sido acrescentada no fim por uma
// versão anterior do app, ou o cabeçalho pode ter mais colunas do que o
// código atual conhece (ignoradas na leitura, nunca perdidas na gravação
// porque `atualizar`/`inserir` só tocam as colunas que conhecem).
//
// Serialização por tipo (`TipoColuna`, declarado em `abas.ts`):
// - `texto`/`data`: sempre string, nunca interpretada (gravar `'TRUE'`,
//   `'123'`, `'{}'` etc. como texto puro e ler de volta exatamente igual).
// - `numero`/`centavos`: sempre `number`; `centavos` exige inteiro.
// - `bool`: só nas colunas declaradas `bool`; grava `'TRUE'`/`'FALSE'`.
// - `json`: objetos/arrays aninhados, uma única célula com `JSON.stringify`.
// Célula vazia (`''`/`undefined`) ⇄ chave ausente no objeto.

function tipoPorNome(colunas: ColunaDefinicao[]): Map<string, TipoColuna> {
  return new Map(colunas.map((coluna) => [coluna.nome, coluna.tipo]))
}

export function objetoParaLinha(
  header: string[],
  colunas: ColunaDefinicao[],
  objeto: Record<string, unknown>,
): unknown[] {
  const tipos = tipoPorNome(colunas)
  return header.map((nomeColuna) => {
    const tipo = tipos.get(nomeColuna) ?? 'texto'
    return valorParaCelula(objeto[nomeColuna], tipo, nomeColuna)
  })
}

export function valorParaCelula(valor: unknown, tipo: TipoColuna, nomeColuna: string): unknown {
  if (valor === undefined || valor === null) return ''

  switch (tipo) {
    case 'bool':
      return valor ? 'TRUE' : 'FALSE'
    case 'json':
      return JSON.stringify(valor)
    case 'centavos':
      if (typeof valor !== 'number' || !Number.isInteger(valor)) {
        throw new Error(
          `Coluna "${nomeColuna}" precisa ser um valor em centavos inteiro: ${String(valor)}`,
        )
      }
      return valor
    case 'numero':
      if (typeof valor !== 'number' || Number.isNaN(valor)) {
        throw new Error(`Coluna "${nomeColuna}" precisa ser um número: ${String(valor)}`)
      }
      return valor
    case 'texto':
    case 'data':
    default:
      return String(valor)
  }
}

export function linhaParaObjeto<T extends Record<string, unknown>>(
  header: string[],
  colunas: ColunaDefinicao[],
  linha: unknown[],
): T {
  const tipos = tipoPorNome(colunas)
  const objeto: Record<string, unknown> = {}

  header.forEach((nomeColuna, indice) => {
    const tipo = tipos.get(nomeColuna)
    // Coluna presente no cabeçalho da planilha mas desconhecida do código
    // atual (de uma versão futura, ou removida): ignora, nunca quebra.
    if (!tipo) return

    const valor = celulaParaValor(linha[indice], tipo)
    if (valor !== undefined) {
      objeto[nomeColuna] = valor
    }
  })

  return objeto as T
}

function celulaParaValor(celula: unknown, tipo: TipoColuna): unknown {
  if (celula === undefined || celula === null || celula === '') return undefined

  switch (tipo) {
    case 'bool':
      return celula === 'TRUE' || celula === true
    case 'json': {
      if (typeof celula !== 'string') return celula
      try {
        return JSON.parse(celula)
      } catch {
        return undefined
      }
    }
    case 'centavos':
    case 'numero':
      return typeof celula === 'number' ? celula : Number(celula)
    case 'texto':
    case 'data':
    default:
      return String(celula)
  }
}
