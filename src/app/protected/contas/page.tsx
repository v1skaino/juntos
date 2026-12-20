import type { CSSProperties } from 'react'
import { SeletorMes } from '@/shared/components/contas/seletor-mes'
import { SeletorSegmentado } from '@/shared/components/contas/seletor-segmentado'
import { ValorGrande } from '@/shared/components/contas/valor-grande'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import { AbaAPagar } from './abas/a-pagar'
import { AbaDividas, TopoDividas } from './abas/dividas'
import { AbaEntradas } from './abas/entradas'
import { useContasPage, type AbaContas } from './hook'

const OPCOES: { valor: AbaContas; rotulo: string }[] = [
  { valor: 'a-pagar', rotulo: 'A pagar' },
  { valor: 'entradas', rotulo: 'Entradas' },
  { valor: 'dividas', rotulo: 'Dívidas' },
]

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

// Contas do mês: o topo nas ondas ("Contas", mês, quanto falta pagar e
// quanto já foi pago) e as três listas, A pagar | Entradas | Dívidas.
export function ContasPage() {
  const { aba, setAba, mes, setMes, aPagar, entradas } = useContasPage()

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-[22px] pt-[18px] pb-10">
      <header className="entra flex items-center justify-between text-white" style={ordem(0)}>
        <h1 className="text-xl font-semibold">Contas</h1>
        <SeletorMes mes={mes} onChange={setMes} />
      </header>

      <div className="entra mt-3.5 min-h-[92px] text-white" style={ordem(1)}>
        {aba === 'a-pagar' && aPagar && (
          <>
            <ValorGrande rotulo="Falta pagar" valor={aPagar.faltaPagar} />
            <p className="text-[13px]">
              {formatarReais(aPagar.jaPago)} já pagos · {aPagar.pagas} de {aPagar.total}
            </p>
          </>
        )}
        {aba === 'entradas' && entradas && (
          <>
            <ValorGrande rotulo="Falta receber" valor={entradas.faltaReceber} />
            <p className="text-[13px]">{formatarReais(entradas.jaRecebido)} já recebidos</p>
          </>
        )}
        {aba === 'dividas' && <TopoDividas mes={mes} />}
      </div>

      <div className="entra mt-[62px]" style={ordem(2)}>
        <SeletorSegmentado opcoes={OPCOES} valor={aba} onChange={setAba} />
      </div>

      <div className="entra" style={ordem(3)}>
        {aba === 'a-pagar' && aPagar && <AbaAPagar mes={mes} aPagar={aPagar} />}
        {aba === 'entradas' && entradas && <AbaEntradas mes={mes} entradas={entradas} />}
        {aba === 'dividas' && <AbaDividas mes={mes} />}
      </div>
    </main>
  )
}
