import { useNavigate } from 'react-router-dom'
import { dataCurta, nomeDoMes } from '@/app/protected/cartoes/formatos'
import { nomeDeQuem, usePessoasDoCasal } from '@/shared/hooks/use-pessoas-do-casal'
import { mesDe } from '@/shared/domain/contas/datas'
import {
  faturaAtual,
  limiteDoCartao,
  type FaturaDoMes,
  type LimiteDoCartao,
} from '@/shared/domain/contas/faturas'
import type { Cartao, Centavos, Mes } from '@/shared/domain/contas/types'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import { hojeLocal } from '@/shared/utils/hoje-local'

export type TomDaSituacao = 'neutro' | 'vencida' | 'paga'

export type SituacaoDaFatura = { texto: string; tom: TomDaSituacao }

export type CartaoDaLista = {
  cartao: Cartao
  /** "Lucas · final 4821" (ou só "Lucas" sem os 4 últimos números). */
  detalhe: string
  situacao: SituacaoDaFatura
  /** A fatura que importa agora (`faturaAtual`): vencida mais antiga ou a próxima. */
  fatura: FaturaDoMes
  limite: LimiteDoCartao
}

// Situação curta da fatura na lista de cartões: "aberta, fecha dia 3",
// "fechada, vence dia 10", "vencida" ou "✓ paga".
export function situacaoNaLista(fatura: FaturaDoMes): SituacaoDaFatura {
  switch (fatura.status) {
    case 'aberta':
      return { texto: `aberta, fecha dia ${Number(fatura.fechamento.slice(8))}`, tom: 'neutro' }
    case 'fechada':
      return { texto: `fechada, vence dia ${Number(fatura.vencimento.slice(8))}`, tom: 'neutro' }
    case 'vencida':
      return { texto: 'vencida', tom: 'vencida' }
    case 'paga':
      return { texto: '✓ paga', tom: 'paga' }
  }
}

// Situação da fatura por dentro: "Aberta · fecha 3/jan · vence 10/jan".
export function situacaoDaFatura(fatura: FaturaDoMes): SituacaoDaFatura {
  const fecha = dataCurta(fatura.fechamento)
  const vence = dataCurta(fatura.vencimento)
  switch (fatura.status) {
    case 'aberta':
      return { texto: `Aberta · fecha ${fecha} · vence ${vence}`, tom: 'neutro' }
    case 'fechada':
      return { texto: `Fechada · fechou ${fecha} · vence ${vence}`, tom: 'neutro' }
    case 'vencida':
      return { texto: `Vencida · venceu ${vence}`, tom: 'vencida' }
    case 'paga':
      return {
        texto: fatura.pagamento ? `✓ paga em ${dataCurta(fatura.pagamento.data)}` : '✓ paga',
        tom: 'paga',
      }
  }
}

type UseCartoesPage = {
  mes: Mes
  nomeDoMes: string
  totalDasFaturas: Centavos
  limiteLivre: Centavos
  ativos: CartaoDaLista[]
  arquivados: Cartao[]
  vazio: boolean
  novoCartao(): void
  abrirFatura(cartaoId: string, mes: Mes): void
}

export function useCartoesPage(): UseCartoesPage {
  useCena('topo')
  const { dados } = useContas()
  const navigate = useNavigate()
  const pessoasDoCasal = usePessoasDoCasal(dados)
  const nomeDe = (id: string) => nomeDeQuem(id, pessoasDoCasal, dados ?? null)

  const hoje = hojeLocal()
  const mes = mesDe(hoje)
  const cartoes = (dados?.cartoes ?? []).filter((c) => !c.apagadoEm)

  const ativos: CartaoDaLista[] = dados
    ? cartoes
        .filter((c) => !c.arquivadoEm)
        .map((cartao) => {
          const fatura = faturaAtual(dados, cartao.id, hoje)
          const dono = nomeDe(cartao.dono)
          return {
            cartao,
            detalhe: cartao.final4 ? `${dono} · final ${cartao.final4}` : dono,
            situacao: situacaoNaLista(fatura),
            fatura,
            limite: limiteDoCartao(dados, cartao.id, hoje),
          }
        })
    : []

  return {
    mes,
    nomeDoMes: nomeDoMes(mes),
    totalDasFaturas: ativos.reduce((soma, c) => soma + c.fatura.total, 0),
    limiteLivre: ativos.reduce((soma, c) => soma + c.limite.disponivel, 0),
    ativos,
    arquivados: cartoes.filter((c) => c.arquivadoEm),
    vazio: cartoes.length === 0,
    novoCartao: () => navigate('/lancar/cartao'),
    abrirFatura: (cartaoId, mesDaFatura) => navigate(`/cartoes/${cartaoId}/${mesDaFatura}`),
  }
}
