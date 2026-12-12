import type { Centavos } from '@/shared/domain/contas/types'

const formatadorReais = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

// Divide `total` em `n` parcelas inteiras; o resto da divisão fica na
// primeira parcela.
export function dividirEmParcelas(total: Centavos, n: number): Centavos[] {
  const base = Math.floor(total / n)
  const resto = total - base * n
  return Array.from({ length: n }, (_, indice) => (indice === 0 ? base + resto : base))
}

// Formata centavos como "R$ 1.234,56"; negativos usam o sinal de menos
// (U+2212) antes do "R$": "− R$ 50,00".
export function formatarReais(c: Centavos): string {
  const negativo = c < 0
  const valorFormatado = formatadorReais.format(Math.abs(c) / 100)
  return negativo ? `− R$ ${valorFormatado}` : `R$ ${valorFormatado}`
}
