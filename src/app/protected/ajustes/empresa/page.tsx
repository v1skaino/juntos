import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { BarraDeLimite } from '@/shared/components/contas/barra-de-limite'
import { ConviteVazio } from '@/shared/components/contas/convite-vazio'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { ValorGrande } from '@/shared/components/contas/valor-grande'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import type { StatusDas } from '@/shared/domain/contas/empresa'
import type { Mes } from '@/shared/domain/contas/types'
import { cn } from '@/shared/utils/cn'
import { useEmpresaPage } from './hook'
import { NovaEmpresa } from './nova-empresa'

const MESES_ABREVIADOS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
]

function abreviacaoDoMes(mes: Mes): string {
  return MESES_ABREVIADOS[Number(mes.slice(5, 7)) - 1] ?? mes
}

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

// Pagável direto no quadradinho: em aberto ou vencido (ainda sem pagamento).
function ehPagavel(status: StatusDas): boolean {
  return status === 'aberto' || status === 'vencido'
}

function estiloDoMes(status: StatusDas): string {
  switch (status) {
    case 'pago':
      return 'bg-paga text-white'
    case 'pago-com-juros':
      // Cor do tema (Coral 2 no padrão), como no protótipo — não é o vinho
      // fixo de atraso/juros em dinheiro (ver "Juros de imposto" abaixo).
      return 'bg-onda-1 text-white'
    case 'vencido':
      return 'ring-vencida text-vencida bg-white ring-1 ring-inset'
    case 'aberto':
      return 'ring-divisoria bg-white ring-1 ring-inset'
    default:
      return 'text-texto-secundario bg-fundo opacity-50'
  }
}

export function EmpresaPage() {
  const {
    empresa,
    ano,
    setAno,
    notas,
    mesAtual,
    dasMeses,
    impostos,
    dasnAnos,
    pagarDas,
    marcarDasnAno,
  } = useEmpresaPage()
  const [mostrarForm, setMostrarForm] = useState(false)

  if (mostrarForm) {
    return (
      <NovaEmpresa
        empresaExistente={empresa ?? undefined}
        onSalvar={() => setMostrarForm(false)}
        onVoltar={() => setMostrarForm(false)}
      />
    )
  }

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
        <h1 className="flex-1 truncate text-center font-medium">
          {empresa?.nome ?? 'Minha empresa'}
        </h1>
        {empresa ? (
          <div className="flex items-center gap-0.5 rounded-full bg-white/20 px-1 py-1">
            <button
              type="button"
              aria-label="Ano anterior"
              onClick={() => setAno(ano - 1)}
              className="flex min-h-11 min-w-8 items-center justify-center text-lg"
            >
              ‹
            </button>
            <span className="px-1 text-[13px]">{ano} ▾</span>
            <button
              type="button"
              aria-label="Próximo ano"
              onClick={() => setAno(ano + 1)}
              className="flex min-h-11 min-w-8 items-center justify-center text-lg"
            >
              ›
            </button>
          </div>
        ) : (
          <span aria-hidden="true" className="size-11" />
        )}
      </header>

      {!empresa && (
        <div className="entra mt-[176px]" style={ordem(1)}>
          <ConviteVazio
            texto="Você ainda não cadastrou uma empresa."
            rotuloBotao="Cadastrar empresa"
            onLancar={() => setMostrarForm(true)}
          />
        </div>
      )}

      {empresa && (
        <>
          <div className="entra mt-[64px] flex flex-col gap-2" style={ordem(1)}>
            <ValorGrande rotulo="Notas emitidas no ano" valor={notas.total} />
            {notas.percentualLimite !== undefined && empresa.limiteAnual !== undefined && (
              <>
                <p className="text-[13px] text-white">
                  {Math.round(notas.percentualLimite)}% do limite anual de{' '}
                  {formatarReais(empresa.limiteAnual)}
                </p>
                <BarraDeLimite usado={notas.total} limite={empresa.limiteAnual} />
              </>
            )}
          </div>

          <section className="entra border-divisoria border-t pt-4" style={ordem(2)}>
            <h2 className="text-[15px] font-semibold">Notas por mês</h2>
            <div className="mt-2.5 flex h-[90px] items-end gap-1.5">
              {notas.porMes.map((m) => {
                const max = Math.max(1, ...notas.porMes.map((x) => x.valor))
                const altura = m.valor > 0 ? Math.max(4, Math.round((m.valor / max) * 100)) : 2
                const destacado = mesAtual !== null && m.mes === mesAtual
                return (
                  <div key={m.mes} className="flex flex-1 flex-col items-center justify-end gap-1">
                    <div
                      data-testid={`barra-notas-${m.mes}`}
                      aria-label={`${abreviacaoDoMes(m.mes)}: ${formatarReais(m.valor)}`}
                      style={{ height: `${altura}%` }}
                      className={cn('w-full rounded-t', destacado ? 'bg-onda-2' : 'bg-forte')}
                    />
                    <span className="text-texto-secundario text-[9px]">
                      {abreviacaoDoMes(m.mes)}
                    </span>
                  </div>
                )
              })}
            </div>
            <p className="text-texto-secundario mt-1.5 text-sm">
              Média de {formatarReais(notas.media)} por mês. Toque num mês para ver as notas.
            </p>
          </section>

          <section className="entra border-divisoria border-t pt-4" style={ordem(3)}>
            <h2 className="flex items-baseline justify-between text-[15px] font-semibold">
              <span>DAS</span>
              <span className="text-sm font-medium">
                {formatarReais(empresa.dasValor)}/mês · vence dia {empresa.dasDia}
              </span>
            </h2>
            <div className="mt-2 grid grid-cols-6 gap-1.5">
              {dasMeses.map(({ mes, status }) => {
                const pagavel = ehPagavel(status)
                return (
                  <button
                    key={mes}
                    type="button"
                    disabled={!pagavel || pagarDas.ocupado}
                    onClick={() => void pagarDas.executar(mes)}
                    aria-label={`DAS de ${abreviacaoDoMes(mes)}: ${status}`}
                    className={cn('rounded-[10px] py-1.5 text-center text-xs', estiloDoMes(status))}
                  >
                    {abreviacaoDoMes(mes)}
                  </button>
                )
              })}
            </div>
            <div className="text-texto-secundario mt-2 flex gap-3.5 text-xs">
              <span>
                <b className="bg-paga mr-1 inline-block size-2.5 rounded-sm" />
                pago
              </span>
              <span>
                <b className="bg-onda-1 mr-1 inline-block size-2.5 rounded-sm" />
                pago com juros
              </span>
              <span>
                <b className="ring-divisoria mr-1 inline-block size-2.5 rounded-sm bg-white ring-1 ring-inset" />
                em aberto
              </span>
            </div>
            <ErroDaAcao erro={pagarDas.erro} />
            <div className="mt-2 flex items-center justify-between py-1 text-[15px]">
              <span>Pago no ano</span>
              <span>{formatarReais(impostos.pago)}</span>
            </div>
            <div className="border-divisoria flex items-center justify-between border-t py-1 text-[15px]">
              <span>Juros de imposto</span>
              <span className="text-vencida">{formatarReais(impostos.juros)}</span>
            </div>
          </section>

          <section className="entra border-divisoria border-t pt-4" style={ordem(4)}>
            <h2 className="text-[15px] font-semibold">DASN-SIMEI</h2>
            {dasnAnos.map(({ ano: anoDasn, situacao }) => (
              <div
                key={anoDasn}
                className="border-divisoria flex items-center justify-between border-t py-2.5 first:border-t-0"
              >
                <span className="text-[15px]">{anoDasn}</span>
                {situacao === 'entregue' ? (
                  <span className="bg-paga/10 text-paga rounded-full px-2.5 py-1 text-xs font-medium">
                    entregue
                  </span>
                ) : (
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        'text-sm',
                        situacao === 'pendente' ? 'text-vencida' : 'text-texto-secundario',
                      )}
                    >
                      {situacao === 'pendente'
                        ? `pendente desde jan/${anoDasn + 1}`
                        : `entregar a partir de jan/${anoDasn + 1}`}
                    </span>
                    <button
                      type="button"
                      disabled={marcarDasnAno.ocupado}
                      onClick={() => void marcarDasnAno.executar(anoDasn)}
                      className="text-forte text-sm font-medium"
                    >
                      Marcar entregue
                    </button>
                  </div>
                )}
              </div>
            ))}
            <ErroDaAcao erro={marcarDasnAno.erro} />
          </section>

          <button
            type="button"
            onClick={() => setMostrarForm(true)}
            style={ordem(5)}
            className="ring-divisoria entra min-h-11 rounded-2xl bg-white font-medium ring-1 ring-inset"
          >
            Editar empresa
          </button>
        </>
      )}
    </main>
  )
}
