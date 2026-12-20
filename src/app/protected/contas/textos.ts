import type { Data, Mes } from '@/shared/domain/contas/types'

// Textos das telas de Contas (datas curtas, meses). Nomes de pessoas vêm de
// `useNomeDe` (`use-pessoas-do-casal`).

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

export function diaDe(data: Data): number {
  return Number(data.slice(8, 10))
}

/** "15/dez" */
export function diaComMes(data: Data): string {
  return `${diaDe(data)}/${MESES[Number(data.slice(5, 7)) - 1].slice(0, 3)}`
}

/** "11/12" */
export function diaMes(data: Data): string {
  return `${data.slice(8, 10)}/${data.slice(5, 7)}`
}

/** "dezembro" */
export function nomeDoMes(mes: Mes): string {
  return MESES[Number(mes.slice(5, 7)) - 1]
}
