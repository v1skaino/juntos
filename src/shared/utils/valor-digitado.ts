import type { Centavos } from '@/shared/domain/contas/types'

const formatadorValor = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

// Texto completo (sem "R$", já sem espaços nas pontas): grupos de milhar
// separados por ponto e, opcionalmente, vírgula com 1 ou 2 casas; ou os
// mesmos dígitos sem separador de milhar.
const FORMATO_VALOR = /^(?:\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{1,2}))?$/

// Lê um valor digitado de qualquer jeito comum em pt-BR ("1.234,56",
// "1234,5", colado com "R$ 50") e devolve centavos inteiros; texto vazio ou
// que não dá para entender devolve `null` (nunca `NaN`), para bloquear o
// salvar em vez de gravar lixo.
export function lerValorDigitado(texto: string): Centavos | null {
  const limpo = texto.replace(/R\$/gi, '').trim()
  if (limpo === '') return null
  if (!FORMATO_VALOR.test(limpo)) return null

  const semMilhar = limpo.replace(/\./g, '')
  const [reaisTexto, centavosTexto = ''] = semMilhar.split(',')
  const reais = Number(reaisTexto)
  const centavos = Number(centavosTexto.padEnd(2, '0'))
  if (Number.isNaN(reais) || Number.isNaN(centavos)) return null

  return reais * 100 + centavos
}

// Formata centavos como "1.234,56" (sem "R$", para dentro de um campo
// editável; para exibição use `formatarReais`).
export function escreverValor(c: Centavos): string {
  return formatadorValor.format(c / 100)
}
