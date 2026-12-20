import { useState } from 'react'
import { useAcao, type ResultadoAcao } from '@/shared/hooks/use-acao'
import { useCena } from '@/shared/hooks/use-cena'
import { useContas } from '@/shared/hooks/use-contas'
import { mesDe } from '@/shared/domain/contas/datas'
import {
  dasDoAno,
  dasnPendentes,
  impostosDoAno,
  notasDoAno,
  type StatusDas,
} from '@/shared/domain/contas/empresa'
import { ocorrenciasDoMes, PREFIXO_DAS } from '@/shared/domain/contas/ocorrencias'
import type { Centavos, Empresa, Mes } from '@/shared/domain/contas/types'
import { hojeLocal } from '@/shared/utils/hoje-local'

export type SituacaoDasn = 'entregue' | 'a-entregar' | 'pendente'

export type UseEmpresaPage = {
  empresa: Empresa | null
  ano: number
  setAno(ano: number): void
  notas: {
    porMes: { mes: Mes; valor: Centavos }[]
    total: Centavos
    media: Centavos
    percentualLimite?: number
  }
  mesAtual: Mes | null
  dasMeses: { mes: Mes; status: StatusDas }[]
  impostos: { pago: Centavos; juros: Centavos }
  dasnAnos: { ano: number; situacao: SituacaoDasn }[]
  pagarDas: ResultadoAcao<[Mes]>
  marcarDasnAno: ResultadoAcao<[number]>
}

// "Minha empresa" (em Ajustes): notas emitidas, DAS e DASN-SIMEI. Ver
// "Empresas, notas e impostos" em
// docs/superpowers/specs/2026-12-11-contas-design.md e
// `docs/prototipos/empresa.html`.
export function useEmpresaPage(): UseEmpresaPage {
  useCena('topo')

  const { dados, acoes } = useContas()
  // `EstadoDasContas` só renderiza a tela com `status: 'ready'`, que só
  // acontece depois de `dados` estar carregado — nunca deveria faltar aqui.
  if (!dados) throw new Error('Tela das contas sem dados carregados.')

  const hoje = hojeLocal()
  const anoDeHoje = Number(hoje.slice(0, 4))
  const [ano, setAno] = useState(anoDeHoje)

  const empresa = dados.empresas.find((e) => !e.apagadoEm) ?? null

  const notas = empresa ? notasDoAno(dados, empresa.id, ano) : { porMes: [], total: 0, media: 0 }

  const mesAtual = empresa && ano === anoDeHoje ? mesDe(hoje) : null

  const dasMeses = empresa ? dasDoAno(dados, empresa.id, ano, hoje) : []
  const impostos = empresa ? impostosDoAno(dados, empresa.id, ano, hoje) : { pago: 0, juros: 0 }

  // Anos pendentes vêm do próprio domínio (do mais antigo ao mais recente);
  // o ano atual entra à parte (ainda não está "pendente" — só passa a
  // avisar a partir de janeiro do ano seguinte — mas já dá para marcar).
  // Um ano entregue dentro do intervalo some de `dasnPendentes` (por
  // definição), mas continua aparecendo aqui, só que como "entregue".
  const anosPendentes = empresa
    ? dasnPendentes(dados, hoje)
        .filter((p) => p.empresaId === empresa.id)
        .map((p) => p.ano)
    : []
  const anosEntregues = empresa
    ? dados.entregasDasn.filter((d) => !d.apagadoEm && d.empresaId === empresa.id).map((d) => d.ano)
    : []
  const dasnAnos = empresa
    ? Array.from(new Set([...anosPendentes, ...anosEntregues, anoDeHoje]))
        .sort((a, b) => a - b)
        .map((a) => {
          const situacao: SituacaoDasn = anosEntregues.includes(a)
            ? 'entregue'
            : a === anoDeHoje
              ? 'a-entregar'
              : 'pendente'
          return { ano: a, situacao }
        })
    : []

  const pagarDas = useAcao((mes: Mes) => {
    if (!empresa) throw new Error('Nenhuma empresa cadastrada.')
    const parcela = ocorrenciasDoMes(dados, mes).find((p) => p.contaId === PREFIXO_DAS + empresa.id)
    if (!parcela) throw new Error('Não tem DAS nesse mês.')
    return acoes.pagarParcela(parcela, parcela.valor, hoje)
  })

  const marcarDasnAno = useAcao((anoDasn: number) => {
    if (!empresa) throw new Error('Nenhuma empresa cadastrada.')
    return acoes.marcarDasn(empresa.id, anoDasn, hoje)
  })

  return {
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
  }
}
