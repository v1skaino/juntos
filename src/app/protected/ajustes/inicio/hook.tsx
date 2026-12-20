import { useState } from 'react'
import { useAcao, type ResultadoAcao } from '@/shared/hooks/use-acao'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import type { Centavos, Data } from '@/shared/domain/contas/types'

export type UseInicioPage = {
  saldoInicial: Centavos | null
  setSaldoInicial(valor: Centavos | null): void
  dataInicio: Data
  setDataInicio(data: Data): void
  salvar: ResultadoAcao<[]>
}

// "Início das contas" (em Ajustes): saldo inicial e data de início — a base
// do saldo acumulado (ver "Saldo" em
// docs/superpowers/specs/2026-12-11-contas-design.md).
export function useInicioPage(): UseInicioPage {
  useCena('topo')

  const { dados, acoes } = useContas()
  // `EstadoDasContas` só renderiza a tela com `status: 'ready'`, que só
  // acontece depois de `dados` estar carregado — nunca deveria faltar aqui.
  if (!dados) throw new Error('Tela das contas sem dados carregados.')

  const [saldoInicial, setSaldoInicial] = useState<Centavos | null>(dados.config.saldoInicial)
  const [dataInicio, setDataInicio] = useState<Data>(dados.config.dataInicio)

  const salvar = useAcao(() => acoes.salvarConfig({ saldoInicial: saldoInicial ?? 0, dataInicio }))

  return { saldoInicial, setSaldoInicial, dataInicio, setDataInicio, salvar }
}
