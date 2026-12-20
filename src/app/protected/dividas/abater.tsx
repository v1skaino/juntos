import { useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { CampoValor } from '@/shared/components/contas/campo-valor'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { mesDe } from '@/shared/domain/contas/datas'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import {
  alocarDevolucao,
  type ContaPessoa,
  type EscolhaDevolucao,
} from '@/shared/domain/contas/pessoas'
import type { Centavos, DadosContas, Data, MovimentoDivida } from '@/shared/domain/contas/types'
import { useAcao } from '@/shared/hooks/use-acao'
import { useContas } from '@/shared/hooks/use-contas'
import { cn } from '@/shared/utils/cn'
import { diaComMes, diaMes, nomeDoMes } from '../contas/textos'
import { totalDepoisDoAbatimento, useDividaPage } from './hook'
import { BOTAO_PRINCIPAL, BOTAO_SECUNDARIO, CAMPO, Cabecalho } from './pecas'

function ordem(n: number): CSSProperties {
  return { '--ordem': n } as CSSProperties
}

type ItemAberto = ContaPessoa['itensComData'][number]

const chaveDoItem = (i: { contaId: string; indice: number }) => `${i.contaId}:${i.indice}`

// "Geladeira · parcela 3 de 10 (10/dez)": o que é o item com data.
function rotuloDoItem(dados: DadosContas, item: ItemAberto): string {
  const descricao =
    dados.contas.find((c) => c.id === item.contaId)?.descricao ??
    dados.movimentosDivida.find((m) => m.id === item.contaId)?.descricao ??
    'Parcela'
  const parcela = item.total && item.total > 1 ? ` · parcela ${item.indice} de ${item.total}` : ''
  return `${descricao}${parcela} (${diaComMes(item.vencimento)})`
}

// Tenta a divisão (padrão ou escolhida) pelo domínio; recusa vira `null`.
function tentarAlocar(
  conta: ContaPessoa,
  valor: Centavos | null,
  data: Data,
  escolha: EscolhaDevolucao | undefined,
): MovimentoDivida['alocacao'] | null {
  if (valor === null || valor <= 0 || !data) return null
  try {
    return alocarDevolucao(conta, valor, mesDe(data), escolha)
  } catch {
    return null
  }
}

// Abater uma dívida (vocês devem) ou registrar uma devolução (devem pra
// vocês): valor nas ondas, data (padrão hoje), quanto falta depois e no mês
// de qual saldo conta. Com itens com data, mostra como o valor se divide
// entre eles e o sem data (pela regra do domínio) e deixa escolher outra
// divisão antes de confirmar.
export function AbaterPage() {
  const navigate = useNavigate()
  const { acoes } = useContas()
  const { hoje, chave, dados, conta, nome, doCasal } = useDividaPage()
  const [valor, setValor] = useState<Centavos | null>(null)
  const [data, setData] = useState<Data>(hoje)
  const [escolhendo, setEscolhendo] = useState(false)
  // Valores escolhidos à mão (por item com data e o sem data); só valem com
  // `escolhendo`.
  const [porItem, setPorItem] = useState<Record<string, Centavos | null>>({})
  const [semData, setSemData] = useState<Centavos | null>(null)

  const confirmar = useAcao(async (v: Centavos, d: Data, escolha?: EscolhaDevolucao) => {
    if (!conta) return
    // Mesma regra (e mensagem) da ação, antes de gravar.
    alocarDevolucao(conta, v, mesDe(d), escolha)
    await acoes.devolucao(conta.pessoaId, v, d, escolha, {
      sentido: conta.sentido,
      credor: conta.credor,
    })
    navigate(`/dividas/${chave}`, { replace: true })
  })

  const voltarPara = `/dividas/${chave}`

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

  const devemos = conta.sentido === 'devemos'
  const abertos = conta.itensComData.filter((i) => i.valor - i.pago > 0)
  const temDivisao = abertos.length > 0

  const escolha: EscolhaDevolucao | undefined = escolhendo
    ? {
        semData: semData ?? 0,
        comData: abertos
          .map((i) => ({
            contaId: i.contaId,
            indice: i.indice,
            valor: porItem[chaveDoItem(i)] ?? 0,
          }))
          .filter((c) => c.valor > 0),
      }
    : undefined

  const padrao = tentarAlocar(conta, valor, data, undefined)
  const alocacao = tentarAlocar(conta, valor, data, escolha)
  const depois =
    alocacao && valor !== null
      ? totalDepoisDoAbatimento(dados, conta, valor, data, alocacao, hoje)
      : null
  const mesDoSaldo = data ? nomeDoMes(mesDe(data)) : ''

  function comecarAEscolher() {
    const base = padrao ?? { semData: 0, comData: [] }
    const valores: Record<string, Centavos | null> = {}
    for (const i of abertos) {
      valores[chaveDoItem(i)] = base.comData
        .filter((c) => chaveDoItem(c) === chaveDoItem(i))
        .reduce((soma, c) => soma + c.valor, 0)
    }
    setPorItem(valores)
    setSemData(base.semData)
    setEscolhendo(true)
  }

  // Antes do início das contas o valor não entra em mês nenhum do saldo:
  // a frase do mês some.
  function textoDoSaldo(v: Centavos): string {
    if (doCasal) return 'Não mexe no saldo do casal.'
    if (!data || data < dados.config.dataInicio) return ''
    return devemos
      ? `Os ${formatarReais(v)} contam como gasto de ${mesDoSaldo}.`
      : `Os ${formatarReais(v)} voltam para o saldo de ${mesDoSaldo}.`
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col px-[22px] pt-[18px] pb-10">
      <Cabecalho
        titulo={devemos ? `Abater dívida com ${nome}` : `Recebi de volta de ${nome}`}
        voltarPara={voltarPara}
      />

      <div className="entra mt-4" style={ordem(1)}>
        <CampoValor
          valor={valor}
          onChange={setValor}
          rotulo={devemos ? 'Quanto você pagou' : 'Quanto você recebeu'}
          grande
        />
      </div>

      <div className="entra mt-[74px] flex flex-col" style={ordem(2)}>
        <label className="flex flex-col gap-1">
          <span className="text-texto-secundario text-sm">
            Data{data === hoje ? ` · Hoje, ${diaMes(hoje)}` : ''}
          </span>
          <input
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            className={CAMPO}
          />
        </label>

        {alocacao && valor !== null && depois !== null && (
          <p className="bg-paga/10 text-paga mt-3 rounded-[14px] px-3.5 py-3 text-sm leading-snug">
            {depois > 0 ? (
              <>
                Depois disso, falta <b className="font-semibold">{formatarReais(depois)}</b>.
              </>
            ) : (
              'Depois disso, fica quitada.'
            )}
            {textoDoSaldo(valor) && ` ${textoDoSaldo(valor)}`}
          </p>
        )}

        {temDivisao && padrao && !escolhendo && (
          <div className="mt-3">
            <p className="text-texto-secundario text-xs">Onde abate:</p>
            <ul className="mt-1 text-sm">
              {padrao.comData.map((c) => {
                const item = abertos.find((i) => chaveDoItem(i) === chaveDoItem(c))
                return (
                  <li key={chaveDoItem(c)} className="flex justify-between gap-2 py-1">
                    <span>{item ? rotuloDoItem(dados, item) : 'Parcela'}</span>
                    <span>{formatarReais(c.valor)}</span>
                  </li>
                )
              })}
              {padrao.semData > 0 && (
                <li className="flex justify-between gap-2 py-1">
                  <span>Sem data</span>
                  <span>{formatarReais(padrao.semData)}</span>
                </li>
              )}
            </ul>
            <button
              type="button"
              onClick={comecarAEscolher}
              className={cn(BOTAO_SECUNDARIO, 'mt-2 w-full')}
            >
              Escolher onde abater
            </button>
          </div>
        )}

        {escolhendo && (
          <div className="mt-3 flex flex-col gap-2.5">
            <p className="text-texto-secundario text-xs">Onde abater</p>
            {abertos.map((i) => (
              <CampoValor
                key={chaveDoItem(i)}
                valor={porItem[chaveDoItem(i)] ?? null}
                onChange={(v) => setPorItem((atual) => ({ ...atual, [chaveDoItem(i)]: v }))}
                rotulo={rotuloDoItem(dados, i)}
              />
            ))}
            {conta.semData > 0 && (
              <CampoValor valor={semData} onChange={setSemData} rotulo="Sem data" />
            )}
          </div>
        )}

        <button
          type="button"
          disabled={confirmar.ocupado || valor === null || !data}
          onClick={() => valor !== null && void confirmar.executar(valor, data, escolha)}
          className={cn(BOTAO_PRINCIPAL, 'mt-[18px]')}
        >
          {devemos ? 'Abater' : 'Recebi de volta'}
        </button>
        <ErroDaAcao erro={confirmar.erro} />
      </div>
    </main>
  )
}
