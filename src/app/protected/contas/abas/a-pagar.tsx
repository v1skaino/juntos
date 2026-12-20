import { Fragment, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAvisoDesfazer } from '@/shared/components/contas/aviso-desfazer'
import { ConfirmarExclusao } from '@/shared/components/contas/confirmar-exclusao'
import { ConviteVazio } from '@/shared/components/contas/convite-vazio'
import { ErroDaAcao } from '@/shared/components/contas/erro-da-acao'
import { LinhaDeConta, type SituacaoLinha } from '@/shared/components/contas/linha-de-conta'
import type {
  APagarDoMes,
  FaturaAPagar,
  ItemAPagar,
  ParcelaAPagar,
} from '@/shared/domain/contas/a-pagar'
import { mesDe } from '@/shared/domain/contas/datas'
import type { DadosContas, Data, Mes, Pagamento } from '@/shared/domain/contas/types'
import { useAcao } from '@/shared/hooks/use-acao'
import { useContas } from '@/shared/hooks/use-contas'
import { useSession } from '@/shared/hooks/use-session'
import { hojeLocal } from '@/shared/utils/hoje-local'
import { diaDe, diaMes, rotuloDoDono, nomeDaPessoa } from '../textos'

type Usuario = ReturnType<typeof useSession>['user']

// Até quantos dias antes do vencimento a linha avisa "vence em N dias".
const DIAS_DO_AVISO = 7

function venceEm(dias: number): string {
  if (dias === 0) return 'vence hoje'
  if (dias === 1) return 'vence amanhã'
  return `vence em ${dias} dias`
}

// "paga por Yasmin" (+ "dia 4" quando foi paga noutro dia que não o do
// vencimento).
function pagaPor(prefixo: string, pagamento: Pagamento, vencimento: Data, usuario: Usuario) {
  const quem = nomeDaPessoa(pagamento.quem, usuario)
  const quando =
    pagamento.data === vencimento
      ? ''
      : mesDe(pagamento.data) === mesDe(vencimento)
        ? ` dia ${diaDe(pagamento.data)}`
        : ` dia ${diaMes(pagamento.data)}`
  return `${prefixo} por ${quem}${quando}`
}

// O que a conta é, quando não há nada mais urgente a dizer.
function tipoDaConta(item: ParcelaAPagar, dados: DadosContas): string {
  const { conta, parcela } = item
  if (conta.empresaId) return 'imposto'
  if (parcela.total !== null && parcela.total > 1) {
    return `parcela ${parcela.indice} de ${parcela.total}`
  }
  if (conta.tipo === 'assinatura') return 'todo mês'
  return dados.categorias.find((c) => c.id === conta.categoriaId)?.nome ?? 'à vista'
}

function situacaoDaParcela(
  item: ParcelaAPagar,
  dados: DadosContas,
  usuario: Usuario,
): SituacaoLinha {
  const { estado, parcela, critica, diasParaVencer } = item
  if (estado.pagamento && estado.status === 'paga-via-cartao') {
    return {
      texto: pagaPor('paga com cartão', estado.pagamento, parcela.vencimento, usuario),
      tom: 'paga',
    }
  }
  if (estado.pagamento && estado.status === 'paga') {
    return { texto: pagaPor('paga', estado.pagamento, parcela.vencimento, usuario), tom: 'paga' }
  }
  const partes =
    estado.status === 'vencida'
      ? ['vencida', tipoDaConta(item, dados)]
      : [diasParaVencer <= DIAS_DO_AVISO ? venceEm(diasParaVencer) : tipoDaConta(item, dados)]
  if (critica) partes.push(`${critica.percentual}% acima`)
  return { texto: partes.join(' · '), tom: estado.status === 'vencida' ? 'vencida' : 'neutro' }
}

function situacaoDaFatura(item: FaturaAPagar, usuario: Usuario): SituacaoLinha {
  const { fatura } = item
  if (fatura.pagamento) {
    return { texto: pagaPor('paga', fatura.pagamento, fatura.vencimento, usuario), tom: 'paga' }
  }
  if (fatura.status === 'vencida') return { texto: 'vencida · cartão', tom: 'vencida' }
  if (fatura.status === 'fechada') {
    return { texto: `fechada, vence ${diaDe(fatura.vencimento)}`, tom: 'neutro' }
  }
  return {
    texto: `fecha ${diaDe(fatura.fechamento)}, vence ${diaDe(fatura.vencimento)}`,
    tom: 'neutro',
  }
}

function pagamentoDoItem(item: ItemAPagar): Pagamento | undefined {
  return item.tipo === 'parcela' ? item.estado.pagamento : item.fatura.pagamento
}

function textoDoDesmarcar(item: ItemAPagar): string {
  if (item.tipo === 'fatura') return `Desmarcar o pagamento da fatura ${item.cartao.apelido}?`
  if (item.estado.status === 'paga-via-cartao') {
    return `Desmarcar o pagamento de ${item.conta.descricao}? A compra no cartão também é apagada.`
  }
  return `Desmarcar o pagamento de ${item.conta.descricao}?`
}

export type AbaAPagarProps = {
  mes: Mes
  aPagar: APagarDoMes
}

// Lista "A pagar": em aberto por vencimento e as pagas esmaecidas no fim. O
// quadradinho marca como paga pelo valor previsto na data de hoje (a fatura,
// pelo total) ou, se já está paga, pede para desmarcar; tocar na linha abre
// o detalhe da conta (ou a fatura do cartão).
export function AbaAPagar({ mes, aPagar }: AbaAPagarProps) {
  const navigate = useNavigate()
  const { dados, acoes } = useContas()
  const { user } = useSession()
  const { avisarExclusao } = useAvisoDesfazer()
  // Item da última ação (marcar ou desmarcar): o erro dela aparece logo
  // abaixo da linha dele.
  const [ultimo, setUltimo] = useState<string | null>(null)
  const [desmarcando, setDesmarcando] = useState<ItemAPagar | null>(null)

  const acao = useAcao(async (item: ItemAPagar, pagamentoId?: string) => {
    if (pagamentoId) {
      await acoes.desmarcarPagamento(pagamentoId)
      avisarExclusao('Pagamento desmarcado')
      return
    }
    const hoje = hojeLocal()
    if (item.tipo === 'parcela') await acoes.pagarParcela(item.parcela, item.parcela.valor, hoje)
    else await acoes.pagarFatura(item.cartao.id, mes, item.fatura.total, hoje)
  })

  if (!dados) return null

  if (aPagar.itens.length === 0) {
    return (
      <ConviteVazio
        texto="Nenhuma conta para pagar neste mês."
        rotuloBotao="Lançar uma conta"
        onLancar={() => navigate('/lancar/conta')}
      />
    )
  }

  function alternar(item: ItemAPagar) {
    if (acao.ocupado) return
    if (item.paga) {
      setDesmarcando(item)
      return
    }
    setUltimo(item.chave)
    void acao.executar(item)
  }

  function confirmarDesmarcar() {
    const item = desmarcando
    setDesmarcando(null)
    const pagamento = item && pagamentoDoItem(item)
    if (!item || !pagamento) return
    setUltimo(item.chave)
    void acao.executar(item, pagamento.id)
  }

  function abrir(item: ItemAPagar) {
    if (item.tipo === 'fatura') navigate(`/cartoes/${item.cartao.id}/${mes}`)
    else {
      const id = encodeURIComponent(item.conta.id)
      navigate(`/contas/${id}?indice=${item.parcela.indice}`)
    }
  }

  return (
    <>
      <section className="mt-1">
        {aPagar.itens.map((item) => (
          <Fragment key={item.chave}>
            <LinhaDeConta
              dia={diaDe(item.vencimento)}
              nome={item.tipo === 'fatura' ? `Fatura ${item.cartao.apelido}` : item.conta.descricao}
              situacao={
                item.tipo === 'fatura'
                  ? situacaoDaFatura(item, user)
                  : situacaoDaParcela(item, dados, user)
              }
              dono={rotuloDoDono(item.tipo === 'fatura' ? item.cartao.dono : item.conta.dono, user)}
              valor={item.valor}
              paga={item.paga}
              onTogglePaga={() => alternar(item)}
              onClick={() => abrir(item)}
            />
            {ultimo === item.chave && <ErroDaAcao erro={acao.erro} />}
          </Fragment>
        ))}
      </section>
      <p className="text-texto-secundario mt-3 text-center text-xs">
        Toque no quadradinho para marcar como paga. Toque na conta para ver os detalhes.
      </p>
      <ConfirmarExclusao
        aberto={desmarcando !== null}
        texto={desmarcando ? textoDoDesmarcar(desmarcando) : ''}
        rotuloConfirmar="Desmarcar"
        onConfirmar={confirmarDesmarcar}
        onCancelar={() => setDesmarcando(null)}
      />
    </>
  )
}
