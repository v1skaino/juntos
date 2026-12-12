import type { DadosContas, Tema } from './types'

const TEMA_PADRAO: Tema = 'coral'

// Tema da pessoa; sem preferência cadastrada (ou apagada), vale `coral`.
export function temaDe(dados: DadosContas, email: string): Tema {
  const preferencia = dados.preferencias.find((p) => p.email === email && !p.apagadoEm)
  return preferencia?.tema ?? TEMA_PADRAO
}
