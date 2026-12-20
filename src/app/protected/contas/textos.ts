import type { Data, Mes } from '@/shared/domain/contas/types'
import { primeiroNome } from '@/shared/hooks/use-pessoas-do-casal'

// Textos das telas de Contas (nomes das pessoas, datas curtas, meses).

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

type Usuario = { email: string; name: string } | null | undefined

// Primeiro nome de quem é do casal: o nome da sessão para quem está usando;
// para o outro, o começo do e-mail ("yasmin.souza@…" → "Yasmin"). As duas
// regras são as de `primeiroNome` (`usePessoasDoCasal`).
export function nomeDaPessoa(email: string, usuario: Usuario): string {
  const nome = usuario && usuario.email === email ? usuario.name : ''
  return primeiroNome(nome, email)
}

// Etiqueta do dono de uma conta: "junto$" ou o primeiro nome.
export function rotuloDoDono(dono: string, usuario: Usuario): string {
  return dono === 'junto' ? 'junto$' : nomeDaPessoa(dono, usuario)
}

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
