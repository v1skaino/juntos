import { useState, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAvisoDesfazer } from '@/shared/components/contas/aviso-desfazer'
import { CampoValor } from '@/shared/components/contas/campo-valor'
import { ConfirmarExclusao } from '@/shared/components/contas/confirmar-exclusao'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { PerguntaEscopo } from '@/shared/components/contas/pergunta-escopo'
import { mesDe } from '@/shared/domain/contas/datas'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import { PREFIXO_DAS } from '@/shared/domain/contas/ocorrencias'
import { jurosEDesconto } from '@/shared/domain/contas/pagamentos'
import type { Centavos, Data } from '@/shared/domain/contas/types'
import { useContas } from '@/shared/hooks/use-contas'
import { useNomeDe } from '@/shared/hooks/use-pessoas-do-casal'
import { cn } from '@/shared/utils/cn'
import { diaComMes, diaDe, diaMes, nomeDoMes } from '../textos'
import { useDetalheConta, type DetalheDaConta } from './hook'
import { PagarComCartao } from './pagar-com-cartao'

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

const BOTAO_PRINCIPAL =
  'bg-forte min-h-[50px] rounded-2xl font-medium text-white disabled:opacity-60'
const BOTAO_SECUNDARIO =
  'text-forte ring-divisoria min-h-[50px] rounded-2xl bg-white font-medium ring-1 ring-inset disabled:opacity-60'

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

// Aviso sob o valor pago: quanto a mais vira juros, quanto a menos vira
// desconto (pelo domínio, `jurosEDesconto`).
function avisoDoValor(previsto: Centavos, pago: Centavos | null): string {
  if (pago === null) return 'Pagou a mais vira juros; a menos vira desconto.'
  const { juros, desconto } = jurosEDesconto(previsto, pago)
  if (juros > 0) return `${formatarReais(juros)} a mais: entra como juros.`
  if (desconto > 0) return `${formatarReais(desconto)} a menos: entra como desconto.`
  return 'Pagou a mais vira juros; a menos vira desconto.'
}

type FormularioDePagamentoProps = {
  previsto: Centavos
  hoje: Data
  ocupado: boolean
  erro: string | null
  onPagar(valor: Centavos, data: Data): void
  onPagarComCartao(): void
}

function FormularioDePagamento({
  previsto,
  hoje,
  ocupado,
  erro,
  onPagar,
  onPagarComCartao,
}: FormularioDePagamentoProps) {
  const [valor, setValor] = useState<Centavos | null>(previsto)
  const [data, setData] = useState<Data>(hoje)

  return (
    <div className="flex flex-col">
      <CampoValor valor={valor} onChange={setValor} rotulo="Valor pago" />
      <label className="mt-2.5 flex flex-col gap-1">
        <span className="text-texto-secundario text-sm">
          Data do pagamento{data === hoje ? ` · Hoje, ${diaMes(hoje)}` : ''}
        </span>
        <input
          type="date"
          value={data}
          onChange={(e) => setData(e.target.value)}
          className="text-forte ring-divisoria min-h-11 rounded-2xl bg-white px-4 py-3 text-base ring-1 outline-none ring-inset"
        />
      </label>
      <p className="text-texto-secundario mx-0.5 my-2.5 text-xs">{avisoDoValor(previsto, valor)}</p>
      <button
        type="button"
        disabled={ocupado || valor === null || !data}
        onClick={() => valor !== null && onPagar(valor, data)}
        className={BOTAO_PRINCIPAL}
      >
        Marcar como paga
      </button>
      <ErroDaAcao erro={erro} />
      <button type="button" onClick={onPagarComCartao} className={`${BOTAO_SECUNDARIO} mt-2.5`}>
        Pagar com cartão
      </button>
    </div>
  )
}

function Historico({ detalhe }: { detalhe: DetalheDaConta }) {
  const { historico, critica } = detalhe
  if (historico.length === 0 && !critica) return null
  return (
    <section className="border-divisoria mt-[18px] border-t py-3.5">
      <h2 className="mb-1.5 text-[15px] font-semibold">Histórico</h2>
      {historico.map(({ mes, valor }, i) => (
        <div
          key={mes}
          className={cn('border-divisoria flex items-center py-2 text-[15px]', i > 0 && 'border-t')}
        >
          <span className="flex-1">{capitalizar(nomeDoMes(mes))}</span>
          <span className="text-texto-secundario text-xs">{formatarReais(valor)}</span>
        </div>
      ))}
      {critica && (
        <p className="text-onda-1 mt-1.5 text-xs">
          Este mês está {critica.percentual}% acima da média dos últimos {historico.length || 3}.
        </p>
      )}
    </section>
  )
}

// Detalhe de uma conta: valor e vencimento nas ondas; pagar (valor e data,
// "a mais = juros, a menos = desconto"), pagar com cartão, ou — já paga —
// quem pagou e desmarcar; histórico dos últimos meses e apagar.
export function DetalheContaPage() {
  const navigate = useNavigate()
  const nomeDe = useNomeDe(useContas().dados)
  const { avisarExclusao } = useAvisoDesfazer()
  const { hoje, detalhe, pagar, desmarcar, apagar } = useDetalheConta()
  const [comCartao, setComCartao] = useState(false)
  const [confirmando, setConfirmando] = useState<'desmarcar' | 'apagar' | 'escopo' | null>(null)
  const [saindo, setSaindo] = useState(false)

  if (!detalhe) {
    if (saindo) return null
    return (
      <main className="mx-auto flex w-full max-w-xl flex-col px-[22px] pt-[18px] pb-10">
        <header className="entra flex min-h-11 items-center text-white" style={ordem(0)}>
          <Link
            to="/contas"
            aria-label="Voltar"
            className="-ml-3 flex size-11 items-center justify-center text-[22px]"
          >
            ‹
          </Link>
        </header>
        <p className="entra mt-[176px] text-center" style={ordem(1)}>
          Conta não encontrada.
        </p>
      </main>
    )
  }

  const { conta, parcela, estado, categoria } = detalhe
  const voltarPara = `/contas?mes=${parcela.mesCompetencia}`
  const multipla = conta.tipo !== 'avista'
  const ehDas = conta.id.startsWith(PREFIXO_DAS)

  if (comCartao) {
    return (
      <PagarComCartao
        conta={conta}
        parcela={parcela}
        hoje={hoje}
        onVoltar={() => setComCartao(false)}
        onPago={() => setComCartao(false)}
      />
    )
  }

  async function lidarComApagar(escopo: 'este' | 'proximos' | 'todos') {
    setConfirmando(null)
    setSaindo(true)
    const ok = await apagar.executar(escopo)
    if (ok) {
      avisarExclusao('Conta apagada')
      navigate(voltarPara)
    } else setSaindo(false)
  }

  async function lidarComDesmarcar() {
    setConfirmando(null)
    if (!estado.pagamento) return
    const ok = await desmarcar.executar(estado.pagamento.id)
    if (ok) avisarExclusao('Pagamento desmarcado')
  }

  const subtitulo = [
    parcela.total !== null && parcela.total > 1
      ? `Parcela ${parcela.indice} de ${parcela.total}`
      : null,
    `Vence ${diaComMes(parcela.vencimento)}`,
    categoria ?? null,
    nomeDe(conta.dono),
  ]
    .filter(Boolean)
    .join(' · ')

  const pago = estado.pagamento
  const viaCartao = estado.status === 'paga-via-cartao'

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-[22px] pt-[18px] pb-10">
      <header className="entra flex min-h-11 items-center text-white" style={ordem(0)}>
        <Link
          to={voltarPara}
          aria-label="Voltar"
          className="-ml-3 flex size-11 items-center justify-center text-[22px]"
        >
          ‹
        </Link>
        <h1 className="flex-1 truncate text-center font-medium">{conta.descricao}</h1>
        {/* O DAS vem da empresa: muda-se por lá, não no formulário de conta. */}
        <Link
          to={
            ehDas
              ? '/ajustes/empresa'
              : `/lancar/conta?editar=${encodeURIComponent(conta.id)}&indice=${parcela.indice}`
          }
          className="-mr-1 flex min-h-11 items-center text-[13px]"
        >
          {ehDas ? 'Ver empresa' : 'Editar'}
        </Link>
      </header>

      <div className="entra mt-[18px] text-center text-white" style={ordem(1)}>
        <p className="text-[34px] leading-tight font-semibold">{formatarReais(parcela.valor)}</p>
        <p className="text-[13px]">{subtitulo}</p>
      </div>

      <div className="entra mt-[74px] flex flex-col" style={ordem(2)}>
        {parcela.cartaoId ? (
          <>
            <p className="text-texto-secundario text-sm">
              Esta compra é paga junto com a fatura do cartão.
            </p>
            <Link
              to={`/cartoes/${parcela.cartaoId}/${parcela.mesFatura ?? mesDe(parcela.vencimento)}`}
              className={`${BOTAO_SECUNDARIO} mt-2.5 flex items-center justify-center`}
            >
              Ver fatura
            </Link>
          </>
        ) : pago ? (
          <>
            <p className="text-paga flex items-center gap-2 text-[15px] font-medium">
              <span
                aria-hidden="true"
                className="bg-paga flex size-6 items-center justify-center rounded-lg text-[13px] text-white"
              >
                ✓
              </span>
              {viaCartao ? 'paga com cartão' : 'paga'}
            </p>
            <p className="text-texto-secundario mt-1.5 text-sm">
              {viaCartao ? 'Paga com cartão' : 'Paga'} por {nomeDe(pago.quem)} dia{' '}
              {diaMes(pago.data)}
              {viaCartao ? '' : ` · ${formatarReais(pago.valor)}`}
              {estado.juros > 0 ? ` · ${formatarReais(estado.juros)} de juros` : ''}
              {estado.desconto > 0 ? ` · ${formatarReais(estado.desconto)} de desconto` : ''}
            </p>
            <button
              type="button"
              disabled={desmarcar.ocupado}
              onClick={() => setConfirmando('desmarcar')}
              className={`${BOTAO_SECUNDARIO} mt-3`}
            >
              Desmarcar pagamento
            </button>
            <ErroDaAcao erro={desmarcar.erro} />
          </>
        ) : (
          <FormularioDePagamento
            key={`${conta.id}:${parcela.indice}`}
            previsto={parcela.valor}
            hoje={hoje}
            ocupado={pagar.ocupado}
            erro={pagar.erro}
            onPagar={(valor, data) => void pagar.executar(valor, data)}
            onPagarComCartao={() => setComCartao(true)}
          />
        )}
      </div>

      <div className="entra" style={ordem(3)}>
        <Historico detalhe={detalhe} />
        {!ehDas && (
          <div className="mt-3.5 flex flex-col items-center">
            <button
              type="button"
              disabled={apagar.ocupado}
              onClick={() => setConfirmando(multipla ? 'escopo' : 'apagar')}
              className="text-vencida min-h-11 font-medium"
            >
              Apagar conta
            </button>
            <ErroDaAcao erro={apagar.erro} />
          </div>
        )}
      </div>

      <ConfirmarExclusao
        aberto={confirmando === 'apagar'}
        texto={`Apagar ${conta.descricao}?`}
        onConfirmar={() => void lidarComApagar('todos')}
        onCancelar={() => setConfirmando(null)}
      />
      <ConfirmarExclusao
        aberto={confirmando === 'desmarcar'}
        texto={
          viaCartao
            ? `Desmarcar o pagamento de ${conta.descricao}? A compra no cartão também é apagada.`
            : `Desmarcar o pagamento de ${conta.descricao}?`
        }
        titulo="Desmarcar pagamento"
        rotuloConfirmar="Desmarcar"
        onConfirmar={() => void lidarComDesmarcar()}
        onCancelar={() => setConfirmando(null)}
      />
      {confirmando === 'escopo' && (
        <PerguntaEscopo
          mudancas={[`Apagar ${conta.descricao} (vence dia ${diaDe(parcela.vencimento)})`]}
          onEscolher={(escopo) => void lidarComApagar(escopo)}
          onCancelar={() => setConfirmando(null)}
        />
      )}
    </main>
  )
}
