import { useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CampoValor } from '@/shared/components/contas/campo-valor'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { Folha } from '@/shared/components/contas/folha'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import type { ContaPessoa } from '@/shared/domain/contas/pessoas'
import type { Centavos, Data, MovimentoDivida } from '@/shared/domain/contas/types'
import { cn } from '@/shared/utils/cn'
import { diaComMes, diaMes } from '../contas/textos'
import {
  comprasEmprestadas,
  historicoDaConta,
  percentualPago,
  useDividaPage,
  type CompraEmprestada,
} from './hook'
import { BOTAO_PRINCIPAL, BOTAO_SECUNDARIO, CAMPO, Cabecalho } from './pecas'

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

/** "02/12/2026" */
function dataCompleta(data: Data): string {
  return `${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}`
}

function Secao({
  titulo,
  children,
  className,
}: {
  titulo: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('py-3.5', className)}>
      <h2 className="mb-1.5 text-[15px] font-semibold">{titulo}</h2>
      <ul>{children}</ul>
    </section>
  )
}

function Linha({
  titulo,
  detalhe,
  valor,
  verde = false,
}: {
  titulo: string
  detalhe: string
  valor: string
  verde?: boolean
}) {
  return (
    <li className="border-divisoria flex items-center gap-2.5 py-[9px] text-[15px] not-first:border-t">
      <div className="min-w-0 flex-1">
        <div className="truncate">{titulo}</div>
        <div className="text-texto-secundario text-xs">{detalhe}</div>
      </div>
      <span className={cn(verde && 'text-paga')}>{valor}</span>
    </li>
  )
}

// Texto de um empréstimo no histórico: o mais antigo é "Dívida criada"; os
// outros, a descrição de quando pegou mais.
function tituloDoEmprestimo(m: MovimentoDivida, primeiro: boolean): string {
  if (primeiro) return 'Dívida criada'
  return m.descricao || 'Aumento da dívida'
}

function detalheDoEmprestimo(m: MovimentoDivida, primeiro: boolean): string {
  const partes = [dataCompleta(m.data)]
  if (primeiro && m.descricao) partes.push(m.descricao)
  if (m.parcelas && m.primeiroVencimento) {
    partes.push(`${m.parcelas}x a partir de ${diaMes(m.primeiroVencimento)}`)
  }
  return partes.join(' · ')
}

function Historico({ conta, rotuloAbatimento }: { conta: ContaPessoa; rotuloAbatimento: string }) {
  const historico = historicoDaConta(conta)
  const primeiroEmprestimo = [...historico].reverse().find((m) => m.tipo === 'emprestimo')
  if (historico.length === 0) return null
  return (
    <Secao titulo="Histórico">
      {historico.map((m) =>
        m.tipo === 'abatimento' ? (
          <Linha
            key={m.id}
            titulo={rotuloAbatimento}
            detalhe={dataCompleta(m.data)}
            valor={`− ${formatarReais(m.valor)}`}
            verde
          />
        ) : (
          <Linha
            key={m.id}
            titulo={tituloDoEmprestimo(m, m === primeiroEmprestimo)}
            detalhe={detalheDoEmprestimo(m, m === primeiroEmprestimo)}
            valor={formatarReais(m.valor)}
          />
        ),
      )}
    </Secao>
  )
}

// Itens com data (parcelas combinadas ou de compras) ainda em aberto.
function ComData({ conta, hoje }: { conta: ContaPessoa; hoje: Data }) {
  const abertos = conta.itensComData.filter((i) => i.valor - i.pago > 0)
  if (abertos.length === 0) return null
  return (
    <Secao titulo="Com data" className="border-divisoria border-t">
      {abertos.map((i) => (
        <li
          key={`${i.contaId}:${i.indice}`}
          className="border-divisoria flex items-center gap-2.5 py-[9px] text-[15px] not-first:border-t"
        >
          <div className="min-w-0 flex-1">
            <div>
              Parcela {i.indice}
              {i.total ? ` de ${i.total}` : ''}
            </div>
            <div
              className={cn(
                'text-xs',
                i.vencimento < hoje ? 'text-vencida' : 'text-texto-secundario',
              )}
            >
              {i.vencimento < hoje ? 'atrasada · ' : 'vence '}
              {diaComMes(i.vencimento)}
            </div>
          </div>
          <span>{formatarReais(i.valor - i.pago)}</span>
        </li>
      ))}
    </Secao>
  )
}

function detalheDaCompra({ conta, cartao, item }: CompraEmprestada): string {
  const partes: string[] = []
  if (cartao) partes.push(cartao.apelido)
  if (item && item.total !== null && item.total > 1) {
    partes.push(`parcela ${item.indice} de ${item.total}`)
  } else {
    partes.push(diaComMes(conta.data))
  }
  return partes.join(' · ')
}

function valorDaCompra({ conta, item }: CompraEmprestada): string {
  if (item && item.total !== null && item.total > 1) return `${formatarReais(item.valor)}/mês`
  if (conta.tipo === 'assinatura' && item) return `${formatarReais(item.valor)}/mês`
  return formatarReais(item?.valor ?? conta.valorTotal)
}

// "R$ 300,00 vencem este mês (fatura de 10/dez)": a parte com data do mês e
// o vencimento mais próximo dela.
function textoDoMes(conta: ContaPessoa, mes: string, ehCompraNoCartao: (id: string) => boolean) {
  if (conta.esteMes <= 0) return null
  const item = conta.itensComData.find((i) => i.mesCompetencia === mes && i.valor - i.pago > 0)
  const quando = item
    ? ehCompraNoCartao(item.contaId)
      ? ` (fatura de ${diaComMes(item.vencimento)})`
      : ` (dia ${diaComMes(item.vencimento)})`
    : ''
  return `${formatarReais(conta.esteMes)} vencem este mês${quando}`
}

function AumentarDivida({
  aberto,
  hoje,
  ocupado,
  erro,
  onFechar,
  onSalvar,
}: {
  aberto: boolean
  hoje: Data
  ocupado: boolean
  erro: string | null
  onFechar(): void
  onSalvar(valor: Centavos, descricao: string, data: Data): void
}) {
  const [valor, setValor] = useState<Centavos | null>(null)
  const [descricao, setDescricao] = useState('')
  const [data, setData] = useState<Data>(hoje)

  return (
    <Folha aberto={aberto} titulo="Aumentar dívida" onFechar={onFechar}>
      <div className="flex flex-col gap-2.5">
        <CampoValor valor={valor} onChange={setValor} rotulo="Quanto pegou a mais" />
        <label className="flex flex-col gap-1">
          <span className="text-texto-secundario text-sm">Para quê</span>
          <input
            type="text"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            className={CAMPO}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-texto-secundario text-sm">Data</span>
          <input
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            className={CAMPO}
          />
        </label>
        <button
          type="button"
          disabled={ocupado || valor === null || !data}
          onClick={() => valor !== null && onSalvar(valor, descricao.trim(), data)}
          className={cn(BOTAO_PRINCIPAL, 'mt-2')}
        >
          Somar à dívida
        </button>
        <ErroDaAcao erro={erro} />
      </div>
    </Folha>
  )
}

// Dívida por dentro. "Vocês devem": falta pagar em destaque, barra, Abater e
// Aumentar dívida, e o histórico. "Devem pra vocês" (a pessoa que deve):
// total, o que vence este mês, "Recebi de volta", as compras emprestadas e
// as devoluções.
export function DividaPage() {
  const { hoje, mes, chave, dados, conta, nome, credorNome, doCasal, aumentar } = useDividaPage()
  const [aumentando, setAumentando] = useState(false)

  if (!conta) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-col px-[22px] pt-[18px] pb-10">
        <Cabecalho titulo="" voltarPara="/contas?aba=dividas" />
        <p className="entra mt-[176px] text-center" style={ordem(1)}>
          Dívida não encontrada.
        </p>
      </main>
    )
  }

  const voltarPara = '/contas?aba=dividas'
  const devemos = conta.sentido === 'devemos'

  async function salvarAumento(valor: Centavos, descricao: string, data: Data) {
    const ok = await aumentar.executar(valor, descricao, data)
    if (ok) setAumentando(false)
  }

  if (devemos) {
    const pago = percentualPago(conta)
    return (
      <main className="mx-auto flex w-full max-w-xl flex-col px-[22px] pt-[18px] pb-10">
        <Cabecalho
          titulo={`Dívida com ${nome}`}
          voltarPara={voltarPara}
          direita={
            doCasal ? undefined : (
              <Link to="/ajustes/pessoas" className="-mr-1 flex min-h-11 items-center text-[13px]">
                Editar
              </Link>
            )
          }
        />

        <div className="entra mt-4 text-center text-white" style={ordem(1)}>
          <p className="text-[13px]">Falta pagar</p>
          <p className="text-4xl leading-tight font-semibold">{formatarReais(conta.total)}</p>
          <p className="text-[13px]">
            de {formatarReais(conta.devido)} · {pago}% pago
          </p>
        </div>

        <div className="entra mt-[62px]" style={ordem(2)}>
          <div
            role="progressbar"
            aria-label="Quanto já foi pago"
            aria-valuenow={pago}
            aria-valuemin={0}
            aria-valuemax={100}
            className="bg-divisoria h-2.5 overflow-hidden rounded"
          >
            <i className="bg-paga block h-full" style={{ width: `${pago}%` }} />
          </div>
          <div className="mt-4 flex gap-2.5">
            {conta.total > 0 && (
              <Link to={`/dividas/${chave}/abater`} className={cn(BOTAO_PRINCIPAL, 'flex-1')}>
                Abater
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                aumentar.limpar()
                setAumentando(true)
              }}
              className={cn(BOTAO_SECUNDARIO, 'flex-1')}
            >
              Aumentar dívida
            </button>
          </div>
        </div>

        <div className="entra mt-4" style={ordem(3)}>
          <Historico conta={conta} rotuloAbatimento="Abatimento" />
          <ComData conta={conta} hoje={hoje} />
          {conta.itensComData.length === 0 && (
            <p className="text-texto-secundario mt-1.5 text-center text-xs">
              Sem data de vencimento: nunca fica atrasada.
            </p>
          )}
        </div>

        {aumentando && (
          <AumentarDivida
            aberto
            hoje={hoje}
            ocupado={aumentar.ocupado}
            erro={aumentar.erro}
            onFechar={() => setAumentando(false)}
            onSalvar={(v, d, dt) => void salvarAumento(v, d, dt)}
          />
        )}
      </main>
    )
  }

  const compras = comprasEmprestadas(dados, conta, mes)
  const emprestimos = conta.movimentos.filter((m) => m.tipo === 'emprestimo')
  const devolucoes = historicoDaConta(conta).filter((m) => m.tipo === 'abatimento')
  const ehCompraNoCartao = (id: string) => Boolean(dados.contas.find((c) => c.id === id)?.cartaoId)
  const doMes = textoDoMes(conta, mes, ehCompraNoCartao)

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-[22px] pt-[18px] pb-10">
      <Cabecalho titulo={nome} voltarPara={voltarPara} />

      <div className="entra mt-4 text-center text-white" style={ordem(1)}>
        <p className="text-[13px]">Deve pra {credorNome}</p>
        <p className="text-4xl leading-tight font-semibold">{formatarReais(conta.total)}</p>
        {doMes && <p className={cn('text-[13px]', conta.atrasado > 0 && 'font-medium')}>{doMes}</p>}
      </div>

      <div className="entra mt-[62px] flex flex-col" style={ordem(2)}>
        {conta.total > 0 ? (
          <Link to={`/dividas/${chave}/abater`} className={BOTAO_PRINCIPAL}>
            Recebi de volta
          </Link>
        ) : (
          <p className="text-paga text-center text-[15px] font-medium">✓ Tudo devolvido</p>
        )}
      </div>

      <div className="entra mt-3.5" style={ordem(3)}>
        {compras.length > 0 && (
          <Secao titulo="Compras emprestadas">
            {compras.map((c) => (
              <Linha
                key={c.conta.id}
                titulo={c.conta.descricao}
                detalhe={detalheDaCompra(c)}
                valor={valorDaCompra(c)}
              />
            ))}
          </Secao>
        )}
        {emprestimos.length > 0 && (
          <Secao
            titulo="Empréstimos"
            className={cn(compras.length > 0 && 'border-divisoria border-t')}
          >
            {emprestimos.map((m) => (
              <Linha
                key={m.id}
                titulo={m.descricao || 'Empréstimo'}
                detalhe={detalheDoEmprestimo(m, false)}
                valor={formatarReais(m.valor)}
              />
            ))}
          </Secao>
        )}
        {devolucoes.length > 0 && (
          <Secao titulo="Devoluções" className="border-divisoria border-t">
            {devolucoes.map((m) => (
              <Linha
                key={m.id}
                titulo="Recebido"
                detalhe={dataCompleta(m.data)}
                valor={formatarReais(m.valor)}
                verde
              />
            ))}
          </Secao>
        )}
      </div>
    </main>
  )
}
