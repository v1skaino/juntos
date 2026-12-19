import type { Agora } from '@/shared/domain/contas/editar-regra'
import { parcelasDaConta } from '@/shared/domain/contas/ocorrencias'
import type { DadosContas } from '@/shared/domain/contas/types'
import { dadosVazios, umaConta, umCartao } from '@/test/shared/domain/contas/dados-de-teste'

// Base comum dos testes dos comandos: hoje é 20/12/2026 e quem usa é a Yasmin.

export const EMAIL = 'yasmin@x.com'
export const HOJE = '2026-12-20'

export function agora(): Agora {
  let n = 0
  return { id: () => `novo-${++n}`, hoje: HOJE, quem: EMAIL }
}

// Compra no cartão em 01/12 (antes do fechamento, dia 3): fatura 2026-12,
// vencida em 10/12, total R$ 100,00. Mais uma conta fora do cartão.
export const compra = umaConta({
  id: 'compra',
  valorTotal: 10000,
  data: '2026-12-01',
  cartaoId: 'cartao-1',
})
export const luz = umaConta({ id: 'luz', descricao: 'Luz', valorTotal: 24100, data: '2026-12-15' })

export function dadosIniciais(mudancas: Partial<DadosContas> = {}): DadosContas {
  return dadosVazios({ cartoes: [umCartao()], contas: [compra, luz], ...mudancas })
}

export const parcelaDaLuz = parcelasDaConta(luz, dadosIniciais(), '2026-12')[0]
export const parcelaDaCompra = parcelasDaConta(compra, dadosIniciais(), '2026-12')[0]
