// Conversão objeto ⇄ linha da planilha. Convenção (ver brief da Tarefa 9):
// números ficam números, objetos/arrays aninhados viram uma coluna com JSON,
// booleanos viram o texto `TRUE`/`FALSE` e célula vazia é `undefined` (a
// chave some do objeto, em vez de aparecer como `''`).

export function objetoParaLinha(colunas: string[], objeto: Record<string, unknown>): unknown[] {
  return colunas.map((coluna) => valorParaCelula(objeto[coluna]))
}

function valorParaCelula(valor: unknown): unknown {
  if (valor === undefined || valor === null) return ''
  if (typeof valor === 'boolean') return valor ? 'TRUE' : 'FALSE'
  if (typeof valor === 'object') return JSON.stringify(valor)
  return valor
}

export function linhaParaObjeto<T extends Record<string, unknown>>(
  colunas: string[],
  linha: unknown[],
): T {
  const objeto: Record<string, unknown> = {}

  colunas.forEach((coluna, indice) => {
    const valor = celulaParaValor(linha[indice])
    if (valor !== undefined) {
      objeto[coluna] = valor
    }
  })

  return objeto as T
}

function celulaParaValor(celula: unknown): unknown {
  if (celula === undefined || celula === null || celula === '') return undefined
  if (celula === 'TRUE') return true
  if (celula === 'FALSE') return false
  if (typeof celula === 'string' && (celula.startsWith('{') || celula.startsWith('['))) {
    try {
      return JSON.parse(celula)
    } catch {
      return celula
    }
  }
  return celula
}
