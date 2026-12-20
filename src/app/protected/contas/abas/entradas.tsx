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
import type { Mes, Recebimento } from '@/shared/domain/contas/types'
import { useAcao } from '@/shared/hooks/use-acao'
import { useContas } from '@/shared/hooks/use-contas'
import { useNomeDe } from '@/shared/hooks/use-pessoas-do-casal'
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

type Desmarcando = { item: ItemRecebido; nome: string }

export type AbaEntradasProps = {
  mes: Mes
  entradas: EntradasDoMes
}

// Lista "Entradas": a receber em cima (recebimentos fixos e a parte do mês
// das devoluções, com "Recebi"; atrasados em vinho), os pausados (com
// "Retomar"), os apagados "Só este mês" ("não vem este mês", com "Voltar a
// receber") e o recebido embaixo (as entradas do mês e, num grupo próprio,
// as devoluções, com ✓ verde).
// Tocar numa entrada ou recebimento abre o formulário dele; o ✓ de um
// recebimento fixo ou de uma devolução desmarca (com "Desfazer").
export function AbaEntradas({ mes, entradas }: AbaEntradasProps) {
  const navigate = useNavigate()
  const { dados, acoes } = useContas()
  const { avisarExclusao } = useAvisoDesfazer()
  const nomeDe: NomeDe = useNomeDe(dados)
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

  const { aReceber, recebido, pausados, naoVem } = entradas
  if (
    aReceber.length === 0 &&
    recebido.length === 0 &&
    pausados.length === 0 &&
    naoVem.length === 0
  ) {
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
      item.tipo === 'devolucao' ? nomeDe(item.movimento.pessoaId) : item.entrada.descricao
    setDesmarcando({ item, nome })
  }

  function confirmarDesmarcar() {
    const atual = desmarcando
    setDesmarcando(null)
    if (!atual) return
    setUltimo(atual.item.chave)
    void desmarcar.executar(atual.item)
  }

  // Entradas em cima (batem com o "já recebidos" do topo) e as devoluções
  // num grupo próprio embaixo (entram no saldo, mas não no "já recebidos").
  const devolucoesRecebidas = recebido.filter((item) => item.tipo === 'devolucao')
  function linhaRecebida(item: ItemRecebido) {
    return (
      <div key={item.chave}>
        <LinhaDeConta
          dia={diaDe(item.data)}
          nome={item.tipo === 'entrada' ? item.entrada.descricao : nomeDe(item.movimento.pessoaId)}
          situacao={situacaoRecebida(item, nomeDe)}
          valor={item.valor}
          paga
          rotuloMarcada="Recebido"
          onTogglePaga={() => alternarRecebido(item)}
          onClick={item.tipo === 'entrada' ? () => editarEntrada(item.entrada.id) : undefined}
        />
        {ultimo === item.chave && <ErroDaAcao erro={desmarcar.erro} />}
      </div>
    )
  }

  function tituloDoRecebi(item: ItemAReceber): string {
    return item.tipo === 'recebimento'
      ? item.recebimento.descricao
      : `Devolução de ${nomeDe(item.pessoaId)}`
  }

  return (
    <>
      <section className="mt-1" aria-label="A receber">
        {aReceber.map((item) => (
          <LinhaDeConta
            key={item.chave}
            dia={diaDe(item.data)}
            nome={item.tipo === 'recebimento' ? item.recebimento.descricao : nomeDe(item.pessoaId)}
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
        {naoVem.map((r) => (
          <div key={`nao-vem:${r.id}`}>
            <LinhaDeConta
              dia={r.dia}
              nome={r.descricao}
              situacao={{ texto: `não vem este mês · ${nomeDe(r.dono)}`, tom: 'neutro' }}
              valor={r.valor}
              paga={false}
              acao={{
                rotulo: 'Voltar a receber',
                desabilitada: retomar.ocupado,
                onClick: () => {
                  setUltimo(`nao-vem:${r.id}`)
                  void retomar.executar(r)
                },
              }}
              onClick={() => editarRecebimento(r.id)}
            />
            {ultimo === `nao-vem:${r.id}` && <ErroDaAcao erro={retomar.erro} />}
          </div>
        ))}
      </section>

      <section aria-label="Recebido">
        {recebido.filter((item) => item.tipo === 'entrada').map(linhaRecebida)}
      </section>
      {devolucoesRecebidas.length > 0 && (
        <section aria-label="Devoluções" className="mt-4">
          <h3 className="text-texto-secundario mb-1 text-xs font-medium">Devoluções</h3>
          {devolucoesRecebidas.map(linhaRecebida)}
        </section>
      )}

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
        titulo={
          desmarcando?.item.tipo === 'devolucao' ? 'Desmarcar devolução' : 'Desmarcar recebimento'
        }
        rotuloConfirmar="Desmarcar"
        onConfirmar={confirmarDesmarcar}
        onCancelar={() => setDesmarcando(null)}
      />
    </>
  )
}
