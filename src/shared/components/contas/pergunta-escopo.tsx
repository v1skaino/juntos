import { Folha } from '@/shared/components/contas/folha'
import type { EscopoEdicao } from '@/shared/domain/contas/editar-regra'

export type PerguntaEscopoProps = {
  mudancas: string[]
  onEscolher(e: EscopoEdicao): void
  onCancelar(): void
  /** Quais escopos oferecer (padrão: os três), na ordem fixa dos botões. */
  escopos?: EscopoEdicao[]
}

const OPCOES: { escopo: EscopoEdicao; rotulo: string }[] = [
  { escopo: 'este', rotulo: 'Só este mês' },
  { escopo: 'proximos', rotulo: 'Este e os próximos' },
  { escopo: 'todos', rotulo: 'Todos os meses' },
]

// Pergunta mostrada depois do "Salvar" ao editar/apagar conta parcelada,
// assinatura ou recebimento fixo: mostra o que mudou e pede o escopo.
export function PerguntaEscopo({ mudancas, onEscolher, onCancelar, escopos }: PerguntaEscopoProps) {
  const opcoes = escopos ? OPCOES.filter((o) => escopos.includes(o.escopo)) : OPCOES
  return (
    <Folha aberto titulo="O que você quer mudar?" onFechar={onCancelar}>
      {mudancas.length > 0 && (
        <ul className="text-texto-secundario mb-4 flex flex-col gap-1 text-sm">
          {mudancas.map((mudanca) => (
            <li key={mudanca}>{mudanca}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-2">
        {opcoes.map((opcao) => (
          <button
            key={opcao.escopo}
            type="button"
            onClick={() => onEscolher(opcao.escopo)}
            className="ring-divisoria text-forte min-h-11 rounded-2xl bg-white px-4 text-left font-medium ring-1 ring-inset"
          >
            {opcao.rotulo}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onCancelar}
        className="text-texto-secundario mt-4 min-h-11 w-full text-center text-sm"
      >
        Cancelar
      </button>
    </Folha>
  )
}
