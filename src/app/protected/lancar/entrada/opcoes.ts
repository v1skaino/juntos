import { useMemo } from 'react'
import type { OpcaoPilula } from '@/shared/components/contas/pilulas'
import type { DadosContas } from '@/shared/domain/contas/types'
import { primeiroNome, usePessoasDoCasal } from '@/shared/hooks/use-pessoas-do-casal'

export type OpcoesDaEntrada = {
  /** E-mail de quem está usando (dono padrão), ou `'junto'` sem sessão. */
  eu: string
  donos: OpcaoPilula<string>[]
  categorias: OpcaoPilula<string>[]
  empresas: OpcaoPilula<string>[]
  /** "Lucas", "Yasmin" ou "junto$". */
  rotuloDoDono(dono: string): string
}

// Opções dos formulários de entrada e de recebimento fixo: de quem é (o
// casal e junto$), as categorias de entrada visíveis e as empresas. O dono,
// a categoria ou a empresa já em uso (`atuais`) que não estaria na lista
// (escondida, apagada, e-mail desconhecido) continua aparecendo, para a
// edição não perder a escolha.
export function useOpcoesDaEntrada(
  dados: DadosContas | null,
  atuais: { dono?: string; categoriaId?: string; empresaId?: string } = {},
): OpcoesDaEntrada {
  const pessoas = usePessoasDoCasal(dados)
  const { dono: donoAtual, categoriaId, empresaId } = atuais

  return useMemo(() => {
    const rotuloDoDono = (dono: string) =>
      dono === 'junto'
        ? 'junto$'
        : (pessoas.find((p) => p.email === dono)?.nome ?? primeiroNome('', dono))
    const categorias = (dados?.categorias ?? [])
      .filter(
        (c) => c.tipo === 'entrada' && ((!c.apagadoEm && !c.escondida) || c.id === categoriaId),
      )
      .map((c) => ({ valor: c.id, rotulo: c.nome }))
    const empresas = (dados?.empresas ?? [])
      .filter((e) => !e.apagadoEm || e.id === empresaId)
      .map((e) => ({ valor: e.id, rotulo: e.nome }))
    const donos = [
      ...pessoas.map((p) => ({ valor: p.email, rotulo: p.nome })),
      { valor: 'junto', rotulo: 'junto$' },
    ]
    if (donoAtual && !donos.some((d) => d.valor === donoAtual)) {
      donos.splice(donos.length - 1, 0, { valor: donoAtual, rotulo: rotuloDoDono(donoAtual) })
    }
    return {
      eu: pessoas[0]?.email ?? 'junto',
      donos,
      categorias,
      empresas,
      rotuloDoDono,
    }
  }, [dados, pessoas, donoAtual, categoriaId, empresaId])
}
