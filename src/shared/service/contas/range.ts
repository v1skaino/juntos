// Monta uma referência de range do Sheets sempre com o nome da aba entre
// aspas simples (obrigatório para nomes com espaço/acento, inofensivo para
// os demais); aspas simples dentro do nome são escapadas dobrando-as, como
// o próprio Sheets exige.
export function rangeDe(nome: string, a1?: string): string {
  const nomeEscapado = nome.replace(/'/g, "''")
  const base = `'${nomeEscapado}'`
  return a1 ? `${base}!${a1}` : base
}

// Letra de coluna do Sheets (A, B, ..., Z, AA, AB, ...) a partir de um
// índice 0-based.
export function colunaLetra(indiceBase0: number): string {
  let n = indiceBase0 + 1
  let letra = ''
  while (n > 0) {
    const resto = (n - 1) % 26
    letra = String.fromCharCode(65 + resto) + letra
    n = Math.floor((n - 1) / 26)
  }
  return letra
}
