import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { CampoValor } from '@/shared/components/contas/campo-valor'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { useInicioPage } from './hook'

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

export function InicioPage() {
  const { saldoInicial, setSaldoInicial, dataInicio, setDataInicio, salvar } = useInicioPage()

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pt-1 pb-10">
      <header className="entra flex min-h-11 items-center text-white" style={ordem(0)}>
        <Link
          to="/ajustes"
          aria-label="Voltar"
          className="-ml-3 flex size-11 items-center justify-center text-[22px]"
        >
          ‹
        </Link>
        <h1 className="flex-1 text-center font-medium">Início das contas</h1>
        <span aria-hidden="true" className="size-11" />
      </header>

      <div className="entra mt-[176px] flex flex-col gap-4" style={ordem(1)}>
        <CampoValor valor={saldoInicial} onChange={setSaldoInicial} rotulo="Saldo inicial" />

        <label className="bg-card flex flex-col gap-1 rounded-2xl px-4 py-3">
          <span className="text-muted-foreground text-xs">Data de início</span>
          <input
            type="date"
            value={dataInicio}
            onChange={(evento) => setDataInicio(evento.target.value)}
            className="text-[17px]"
          />
        </label>

        <button
          type="button"
          disabled={salvar.ocupado || saldoInicial === null}
          onClick={() => void salvar.executar()}
          className="bg-forte min-h-11 rounded-2xl font-medium text-white disabled:opacity-60"
        >
          {salvar.ocupado ? 'Salvando…' : 'Salvar'}
        </button>
        <ErroDaAcao erro={salvar.erro} />
      </div>
    </main>
  )
}
