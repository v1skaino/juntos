import { somarMeses } from '@/shared/domain/contas/datas'
import type { Mes } from '@/shared/domain/contas/types'
import { hojeLocal } from '@/shared/utils/hoje-local'

export type SeletorMesProps = {
  mes: Mes
  onChange(m: Mes): void
}

const NOMES_DOS_MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

function nomeDoMes(mes: Mes): string {
  const [anoTexto, mesTexto] = mes.split('-')
  const nome = NOMES_DOS_MESES[Number(mesTexto) - 1]
  const anoDeHoje = hojeLocal().slice(0, 4)
  return anoTexto === anoDeHoje ? nome : `${nome} ${anoTexto}`
}

// "Dezembro ▾" (com o ano quando não é o de hoje) e setas para o mês
// anterior/seguinte, atravessando o ano sem problema (dez → jan → dez).
export function SeletorMes({ mes, onChange }: SeletorMesProps) {
  return (
    <div className="flex items-center gap-1 rounded-full bg-white/20 px-1 py-1 text-white">
      <button
        type="button"
        aria-label="Mês anterior"
        onClick={() => onChange(somarMeses(mes, -1))}
        className="flex min-h-11 min-w-8 items-center justify-center text-lg"
      >
        ‹
      </button>
      <span className="px-1 text-[13px]">{nomeDoMes(mes)} ▾</span>
      <button
        type="button"
        aria-label="Próximo mês"
        onClick={() => onChange(somarMeses(mes, 1))}
        className="flex min-h-11 min-w-8 items-center justify-center text-lg"
      >
        ›
      </button>
    </div>
  )
}
