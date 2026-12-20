import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { aPagarDoMes, type APagarDoMes } from '@/shared/domain/contas/a-pagar'
import { mesDe } from '@/shared/domain/contas/datas'
import { entradasDoMes, type EntradasDoMes } from '@/shared/domain/contas/entradas-do-mes'
import type { Mes } from '@/shared/domain/contas/types'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import { hojeLocal } from '@/shared/utils/hoje-local'

export type AbaContas = 'a-pagar' | 'entradas' | 'dividas'

const ABAS: AbaContas[] = ['a-pagar', 'entradas', 'dividas']

function abaValida(valor: string | null): AbaContas {
  return ABAS.includes(valor as AbaContas) ? (valor as AbaContas) : 'a-pagar'
}

function mesValido(valor: string | null, padrao: Mes): Mes {
  return valor && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor) ? valor : padrao
}

type UseContasPage = {
  aba: AbaContas
  setAba(aba: AbaContas): void
  mes: Mes
  setMes(mes: Mes): void
  /** `null` enquanto as contas não carregaram. */
  aPagar: APagarDoMes | null
  /** `null` enquanto as contas não carregaram. */
  entradas: EntradasDoMes | null
}

// Aba e mês ficam na busca (`?aba=…&mes=…`): voltar do detalhe de uma conta
// mantém onde a pessoa estava. Sem `?aba=`, abre em "A pagar"; sem `?mes=`,
// no mês de hoje.
export function useContasPage(): UseContasPage {
  useCena('topo')

  const { dados } = useContas()
  const [busca, setBusca] = useSearchParams()
  const hoje = hojeLocal()
  const aba = abaValida(busca.get('aba'))
  const mes = mesValido(busca.get('mes'), mesDe(hoje))

  const trocar = useCallback(
    (chave: 'aba' | 'mes', valor: string) =>
      setBusca(
        (atual) => {
          const nova = new URLSearchParams(atual)
          nova.set(chave, valor)
          return nova
        },
        { replace: true },
      ),
    [setBusca],
  )

  const aPagar = useMemo(() => (dados ? aPagarDoMes(dados, mes, hoje) : null), [dados, mes, hoje])
  const entradas = useMemo(
    () => (dados ? entradasDoMes(dados, mes, hoje) : null),
    [dados, mes, hoje],
  )

  return {
    aba,
    setAba: (a) => trocar('aba', a),
    mes,
    setMes: (m) => trocar('mes', m),
    aPagar,
    entradas,
  }
}
