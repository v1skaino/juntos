import type { Data, Mes } from '@/shared/domain/contas/types'
import { hojeLocal } from '@/shared/utils/hoje-local'

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

// "dezembro" (com "de 2027" quando o ano não é o de hoje).
export function nomeDoMes(mes: Mes): string {
  const [ano, numero] = mes.split('-')
  const nome = MESES[Number(numero) - 1]
  return ano === hojeLocal().slice(0, 4) ? nome : `${nome} de ${ano}`
}

// "12/dez".
export function dataCurta(data: Data): string {
  const [, mes, dia] = data.split('-')
  return `${Number(dia)}/${MESES[Number(mes) - 1].slice(0, 3)}`
}
