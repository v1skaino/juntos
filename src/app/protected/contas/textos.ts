import type { Data, Mes } from '@/shared/domain/contas/types'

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

function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? ''
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

// Primeiro nome de quem é do casal: o nome da sessão para quem está usando;
// para o outro, o começo do e-mail ("yasmin.souza@…" → "Yasmin").
export function nomeDaPessoa(email: string, usuario: Usuario): string {
  if (usuario && usuario.email === email && usuario.name && usuario.name !== email) {
    return primeiroNome(usuario.name)
  }
  const local = email.split('@')[0] ?? email
  return capitalizar(local.split(/[._-]/)[0] ?? local)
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
