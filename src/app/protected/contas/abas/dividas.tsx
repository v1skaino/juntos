import { useMemo, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  chaveDaDivida,
  ehDoCasal,
  percentualPago,
  ultimoAbatimento,
  useNomeDaPessoa,
} from '@/app/protected/dividas/hook'
import { ConviteVazio } from '@/shared/components/contas/convite-vazio'
import { ValorGrande } from '@/shared/components/contas/valor-grande'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import { contasPorPessoa, type ContaPessoa } from '@/shared/domain/contas/pessoas'
import type { Centavos, DadosContas, Mes } from '@/shared/domain/contas/types'
import { useContas } from '@/shared/hooks/use-contas'
import { cn } from '@/shared/utils/cn'
import { hojeLocal } from '@/shared/utils/hoje-local'
import { diaComMes, nomeDoMes } from '../textos'

type GruposDeDividas = {
  vocesDevem: ContaPessoa[]
  devemPraVoces: ContaPessoa[]
  /** Dívidas entre o próprio casal (Lucas ↔ Yasmin), à parte. */
  entreVoces: ContaPessoa[]
  quitadas: ContaPessoa[]
  totalVocesDevem: Centavos
  totalDevemPraVoces: Centavos
}

function somarTotais(lista: ContaPessoa[]): Centavos {
  return lista.reduce((soma, c) => soma + c.total, 0)
}

// Contas por pessoa do mês separadas em grupos: com gente de fora, por
// sentido; entre o casal, num grupo só delas (no fim, fácil de mudar de
// lugar); quitadas (que já tiveram algo devido) por último.
function agrupar(dados: DadosContas, mes: Mes): GruposDeDividas {
  const contas = contasPorPessoa(dados, mes, hojeLocal())
  const abertas = contas.filter((c) => !c.quitada)
  const deFora = abertas.filter((c) => !ehDoCasal(dados, c.pessoaId))
  const vocesDevem = deFora.filter((c) => c.sentido === 'devemos')
  const devemPraVoces = deFora.filter((c) => c.sentido === 'devem')
  return {
    vocesDevem,
    devemPraVoces,
    entreVoces: abertas.filter((c) => ehDoCasal(dados, c.pessoaId)),
    quitadas: contas.filter((c) => c.quitada && c.devido > 0),
    totalVocesDevem: somarTotais(vocesDevem),
    totalDevemPraVoces: somarTotais(devemPraVoces),
  }
}

function useGrupos(mes: Mes): GruposDeDividas | null {
  const { dados } = useContas()
  return useMemo(() => (dados ? agrupar(dados, mes) : null), [dados, mes])
}

/** "ago/2026" */
function mesCurtoComAno(mes: Mes): string {
  return `${nomeDoMes(mes).slice(0, 3)}/${mes.slice(0, 4)}`
}

export type AbaDividasProps = { mes: Mes }

// Topo das ondas na aba Dívidas: quanto vocês devem e quanto devem pra vocês
// (só com gente de fora).
export function TopoDividas({ mes }: AbaDividasProps) {
  const grupos = useGrupos(mes)
  if (!grupos) return null
  return (
    <>
      <ValorGrande rotulo="Vocês devem" valor={grupos.totalVocesDevem} />
      <p className="text-[13px]">Devem pra vocês {formatarReais(grupos.totalDevemPraVoces)}</p>
    </>
  )
}

function Grupo({
  titulo,
  children,
  primeiro,
}: {
  titulo: string
  children: ReactNode
  primeiro: boolean
}) {
  return (
    <section className={cn('py-3.5', !primeiro && 'border-divisoria border-t')}>
      <h2 className="mb-1.5 text-[15px] font-semibold">{titulo}</h2>
      <ul>{children}</ul>
    </section>
  )
}

function LinhaDeDivida({ conta, children }: { conta: ContaPessoa; children: ReactNode }) {
  return (
    <li className="border-divisoria not-first:border-t">
      <Link to={`/dividas/${chaveDaDivida(conta)}`} className="block min-h-11 pt-2.5 pb-3">
        {children}
      </Link>
    </li>
  )
}

function BarraDePago({ conta }: { conta: ContaPessoa }) {
  const pago = percentualPago(conta)
  return (
    <div
      role="progressbar"
      aria-label="Quanto já foi pago"
      aria-valuenow={pago}
      aria-valuemin={0}
      aria-valuemax={100}
      className="bg-divisoria h-1.5 overflow-hidden rounded"
    >
      <i className="bg-paga block h-full" style={{ width: `${pago}%` }} />
    </div>
  )
}

// Dívidas do mês: "Vocês devem" (falta X de Y, barra e último abatimento),
// "Devem pra vocês" (total, quanto vence no mês e para quem deve), "Entre
// vocês" e as quitadas no fim. Sem nada em aberto, o convite para lançar.
export function AbaDividas({ mes }: AbaDividasProps) {
  const navigate = useNavigate()
  const grupos = useGrupos(mes)
  const nomeDe = useNomeDaPessoa()
  if (!grupos) return null

  const { vocesDevem, devemPraVoces, entreVoces, quitadas } = grupos
  const nenhumaAberta = vocesDevem.length + devemPraVoces.length + entreVoces.length === 0
  let secoes = 0
  const primeiro = () => secoes++ === 0

  return (
    <>
      {nenhumaAberta && (
        <ConviteVazio
          texto="Nenhuma dívida em aberto."
          rotuloBotao="Lançar uma dívida"
          onLancar={() => navigate('/lancar/divida')}
        />
      )}

      {vocesDevem.length > 0 && (
        <Grupo titulo="Vocês devem" primeiro={primeiro()}>
          {vocesDevem.map((conta) => {
            const ultimo = ultimoAbatimento(conta)
            return (
              <LinhaDeDivida key={chaveDaDivida(conta)} conta={conta}>
                <div className="flex justify-between gap-2 text-[15px]">
                  <span>{nomeDe(conta.pessoaId)}</span>
                  <span>falta {formatarReais(conta.total)}</span>
                </div>
                <div className="text-texto-secundario mt-[3px] mb-1.5 flex justify-between gap-2 text-xs">
                  <span>
                    {nomeDe(conta.credor)}
                    {ultimo ? ` · último abatimento ${diaComMes(ultimo.data)}` : ''}
                  </span>
                  <span>de {formatarReais(conta.devido)}</span>
                </div>
                <BarraDePago conta={conta} />
              </LinhaDeDivida>
            )
          })}
        </Grupo>
      )}

      {devemPraVoces.length > 0 && (
        <Grupo titulo="Devem pra vocês" primeiro={primeiro()}>
          {devemPraVoces.map((conta) => (
            <LinhaDeDivida key={chaveDaDivida(conta)} conta={conta}>
              <div className="flex justify-between gap-2 text-[15px]">
                <span>{nomeDe(conta.pessoaId)}</span>
                <span>{formatarReais(conta.total)}</span>
              </div>
              <div className="text-texto-secundario mt-[3px] flex justify-between gap-2 text-xs">
                <span>deve pra {nomeDe(conta.credor)}</span>
                {conta.esteMes > 0 && (
                  <span className={conta.atrasado > 0 ? 'text-vencida' : 'text-forte'}>
                    {formatarReais(conta.esteMes)} este mês
                  </span>
                )}
              </div>
            </LinhaDeDivida>
          ))}
        </Grupo>
      )}

      {entreVoces.length > 0 && (
        <Grupo titulo="Entre vocês" primeiro={primeiro()}>
          {entreVoces.map((conta) => {
            const devedor = conta.sentido === 'devem' ? conta.pessoaId : conta.credor
            const recebe = conta.sentido === 'devem' ? conta.credor : conta.pessoaId
            return (
              <LinhaDeDivida key={chaveDaDivida(conta)} conta={conta}>
                <div className="flex justify-between gap-2 text-[15px]">
                  <span>{nomeDe(devedor)}</span>
                  <span>{formatarReais(conta.total)}</span>
                </div>
                <div className="text-texto-secundario mt-[3px] flex justify-between gap-2 text-xs">
                  <span>deve pra {nomeDe(recebe)}</span>
                  {conta.esteMes > 0 && (
                    <span className={conta.atrasado > 0 ? 'text-vencida' : 'text-forte'}>
                      {formatarReais(conta.esteMes)} este mês
                    </span>
                  )}
                </div>
              </LinhaDeDivida>
            )
          })}
        </Grupo>
      )}

      {quitadas.length > 0 && (
        <section className={cn('py-3.5', !primeiro() && 'border-divisoria border-t')}>
          <h2 className="text-texto-secundario mb-1.5 text-[15px] font-medium">Quitadas</h2>
          <ul>
            {quitadas.map((conta) => {
              const ultimo = ultimoAbatimento(conta)
              return (
                <li key={chaveDaDivida(conta)}>
                  <Link
                    to={`/dividas/${chaveDaDivida(conta)}`}
                    className="text-texto-secundario flex min-h-11 items-center text-xs"
                  >
                    {nomeDe(conta.pessoaId)}
                    {ultimo ? ` · quitada em ${mesCurtoComAno(ultimo.data.slice(0, 7))}` : ''}
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}
