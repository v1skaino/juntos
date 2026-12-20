import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAvisoDesfazer } from '@/shared/components/contas/aviso-desfazer'
import { ConfirmarExclusao } from '@/shared/components/contas/confirmar-exclusao'
import { ConviteVazio } from '@/shared/components/contas/convite-vazio'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { LinhaDeConta, type SituacaoLinha } from '@/shared/components/contas/linha-de-conta'
import { formatarReais } from '@/shared/domain/contas/dinheiro'
import type {
  EntradasDoMes,
  ItemAReceber,
  ItemRecebido,
} from '@/shared/domain/contas/entradas-do-mes'
import type { DadosContas, Mes, Recebimento } from '@/shared/domain/contas/types'
import { useAcao } from '@/shared/hooks/use-acao'
import { useContas } from '@/shared/hooks/use-contas'
import { primeiroNome, usePessoasDoCasal } from '@/shared/hooks/use-pessoas-do-casal'
import { hojeLocal } from '@/shared/utils/hoje-local'
import { diaDe, diaMes } from '../textos'
import { FolhaRecebi, type ConfirmacaoRecebi } from './recebi'

type NomeDe = (dono: string) => string

function situacaoAReceber(item: ItemAReceber, nomeDe: NomeDe): SituacaoLinha {
  const tom = item.atrasado ? 'vencida' : 'neutro'
  if (item.tipo === 'devolucao') {
    const partes = [
      item.atrasado && 'atrasado',
      'parte deste mês do empréstimo',
      item.atrasadoAnterior > 0 && `inclui ${formatarReais(item.atrasadoAnterior)} atrasado`,
    ]
    return { texto: partes.filter(Boolean).join(' · '), tom }
  }
  const { recebimento } = item
  const partes = [
    item.atrasado ? 'atrasado' : 'todo mês',
    recebimento.empresaId && 'com nota',
    nomeDe(recebimento.dono),
  ]
  return { texto: partes.filter(Boolean).join(' · '), tom }
}

function situacaoRecebida(item: ItemRecebido, nomeDe: NomeDe): SituacaoLinha {
  if (item.tipo === 'devolucao') return { texto: 'recebido · devolução', tom: 'paga' }
  const partes = [
    item.noMes ? 'recebido' : `recebido em ${diaMes(item.data)}`,
    item.comNota && 'com nota',
    nomeDe(item.entrada.dono),
  ]
  return { texto: partes.filter(Boolean).join(' · '), tom: 'paga' }
}

function nomeDaPessoaDeFora(dados: DadosContas, pessoaId: string): string {
  return dados.pessoas.find((p) => p.id === pessoaId)?.nome ?? pessoaId
}

type Desmarcando = { item: ItemRecebido; nome: string }

export type AbaEntradasProps = {
  mes: Mes
  entradas: EntradasDoMes
}

// Lista "Entradas": a receber em cima (recebimentos fixos e a parte do mês
// das devoluções, com "Recebi"; atrasados em vinho), os pausados (com
// "Retomar") e o recebido embaixo (tudo que entrou no mês, com ✓ verde).
// Tocar numa entrada ou recebimento abre o formulário dele; o ✓ de um
// recebimento fixo ou de uma devolução desmarca (com "Desfazer").
export function AbaEntradas({ mes, entradas }: AbaEntradasProps) {
  const navigate = useNavigate()
  const { dados, acoes } = useContas()
  const { avisarExclusao } = useAvisoDesfazer()
  const pessoas = usePessoasDoCasal(dados)
  const hoje = hojeLocal()
  const [recebendo, setRecebendo] = useState<ItemAReceber | null>(null)
  const [desmarcando, setDesmarcando] = useState<Desmarcando | null>(null)
  const [ultimo, setUltimo] = useState<string | null>(null)

  const receber = useAcao(async (item: ItemAReceber, c: ConfirmacaoRecebi) => {
    if (item.tipo === 'recebimento') {
      await acoes.receber(item.recebimento.id, mes, c.valor, c.data)
    } else {
      await acoes.devolucao(item.pessoaId, c.valor, c.data, undefined, {
        sentido: 'devem',
        ...(c.credor && { credor: c.credor }),
      })
    }
  })
  const desmarcar = useAcao(async (item: ItemRecebido) => {
    if (item.tipo === 'devolucao') {
      await acoes.salvarMovimentoDivida({ ...item.movimento, apagadoEm: hoje })
      avisarExclusao('Devolução desmarcada')
    } else {
      await acoes.salvarEntrada({ ...item.entrada, apagadoEm: hoje })
      avisarExclusao('Recebimento desmarcado')
    }
  })
  const retomar = useAcao((r: Recebimento) => acoes.retomarRecebimento(r.id, mes))

  if (!dados) return null
  const nomeDeFora = (pessoaId: string) => nomeDaPessoaDeFora(dados, pessoaId)

  const nomeDe: NomeDe = (dono) => {
    if (dono === 'junto') return 'junto$'
    return pessoas.find((p) => p.email === dono)?.nome ?? primeiroNome('', dono)
  }

  const { aReceber, recebido, pausados } = entradas
  if (aReceber.length === 0 && recebido.length === 0 && pausados.length === 0) {
    return (
      <ConviteVazio
        texto="Nenhuma entrada neste mês."
        rotuloBotao="Lançar uma entrada"
        onLancar={() => navigate('/lancar/entrada')}
      />
    )
  }

  const editarRecebimento = (id: string) =>
    navigate(`/lancar/recebimento?editar=${encodeURIComponent(id)}&mes=${mes}`)
  const editarEntrada = (id: string) => navigate(`/lancar/entrada?editar=${encodeURIComponent(id)}`)

  async function confirmarRecebi(c: ConfirmacaoRecebi) {
    if (!recebendo) return
    const ok = await receber.executar(recebendo, c)
    if (ok) setRecebendo(null)
  }

  function alternarRecebido(item: ItemRecebido) {
    if (item.tipo === 'entrada' && !item.entrada.recebimentoId) {
      editarEntrada(item.entrada.id)
      return
    }
    const nome =
      item.tipo === 'devolucao' ? nomeDeFora(item.movimento.pessoaId) : item.entrada.descricao
    setDesmarcando({ item, nome })
  }

  function confirmarDesmarcar() {
    const atual = desmarcando
    setDesmarcando(null)
    if (!atual) return
    setUltimo(atual.item.chave)
    void desmarcar.executar(atual.item)
  }

  function tituloDoRecebi(item: ItemAReceber): string {
    return item.tipo === 'recebimento'
      ? item.recebimento.descricao
      : `Devolução de ${nomeDeFora(item.pessoaId)}`
  }

  return (
    <>
      <section className="mt-1" aria-label="A receber">
        {aReceber.map((item) => (
          <LinhaDeConta
            key={item.chave}
            dia={diaDe(item.data)}
            nome={
              item.tipo === 'recebimento' ? item.recebimento.descricao : nomeDeFora(item.pessoaId)
            }
            situacao={situacaoAReceber(item, nomeDe)}
            valor={item.valor}
            paga={false}
            acao={{
              rotulo: 'Recebi',
              onClick: () => {
                receber.limpar()
                setRecebendo(item)
              },
            }}
            onClick={
              item.tipo === 'recebimento' ? () => editarRecebimento(item.recebimento.id) : undefined
            }
          />
        ))}
        {pausados.map((r) => (
          <div key={r.id}>
            <LinhaDeConta
              dia={r.dia}
              nome={r.descricao}
              situacao={{ texto: `pausado · ${nomeDe(r.dono)}`, tom: 'neutro' }}
              valor={r.valor}
              paga={false}
              acao={{
                rotulo: 'Retomar',
                desabilitada: retomar.ocupado,
                onClick: () => {
                  setUltimo(`pausado:${r.id}`)
                  void retomar.executar(r)
                },
              }}
              onClick={() => editarRecebimento(r.id)}
            />
            {ultimo === `pausado:${r.id}` && <ErroDaAcao erro={retomar.erro} />}
          </div>
        ))}
      </section>

      <section aria-label="Recebido">
        {recebido.map((item) => (
          <div key={item.chave}>
            <LinhaDeConta
              dia={diaDe(item.data)}
              nome={
                item.tipo === 'entrada'
                  ? item.entrada.descricao
                  : nomeDeFora(item.movimento.pessoaId)
              }
              situacao={situacaoRecebida(item, nomeDe)}
              valor={item.valor}
              paga
              rotuloMarcada="Recebido"
              onTogglePaga={() => alternarRecebido(item)}
              onClick={item.tipo === 'entrada' ? () => editarEntrada(item.entrada.id) : undefined}
            />
            {ultimo === item.chave && <ErroDaAcao erro={desmarcar.erro} />}
          </div>
        ))}
      </section>

      {recebendo && (
        <FolhaRecebi
          key={recebendo.chave}
          item={recebendo}
          titulo={tituloDoRecebi(recebendo)}
          hoje={hoje}
          ocupado={receber.ocupado}
          erro={receber.erro}
          nomeDe={nomeDe}
          onConfirmar={(c) => void confirmarRecebi(c)}
          onFechar={() => setRecebendo(null)}
        />
      )}
      <ConfirmarExclusao
        aberto={desmarcando !== null}
        texto={
          desmarcando
            ? desmarcando.item.tipo === 'devolucao'
              ? `Desmarcar a devolução de ${desmarcando.nome}?`
              : `Desmarcar o recebimento de ${desmarcando.nome}?`
            : ''
        }
        rotuloConfirmar="Desmarcar"
        onConfirmar={confirmarDesmarcar}
        onCancelar={() => setDesmarcando(null)}
      />
    </>
  )
}
