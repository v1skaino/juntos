import { Folha } from '@/shared/components/contas/folha'

export type ConfirmarExclusaoProps = {
  aberto: boolean
  texto: string
  /** Título da folha (padrão: "Confirmar exclusão"). */
  titulo?: string
  /** Texto do botão vinho (padrão: "Apagar"). */
  rotuloConfirmar?: string
  onConfirmar(): void
  onCancelar(): void
}

// Confirmação pedida antes de qualquer exclusão (depois dela, quem chamar
// mostra o aviso "Desfazer" por 10 s via `AvisoDesfazer`).
export function ConfirmarExclusao({
  aberto,
  texto,
  titulo = 'Confirmar exclusão',
  rotuloConfirmar = 'Apagar',
  onConfirmar,
  onCancelar,
}: ConfirmarExclusaoProps) {
  return (
    <Folha aberto={aberto} titulo={titulo} onFechar={onCancelar}>
      <p className="mb-6 text-base">{texto}</p>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onConfirmar}
          className="bg-vencida min-h-11 rounded-2xl font-medium text-white"
        >
          {rotuloConfirmar}
        </button>
        <button
          type="button"
          onClick={onCancelar}
          className="text-forte ring-divisoria min-h-11 rounded-2xl bg-white font-medium ring-1 ring-inset"
        >
          Cancelar
        </button>
      </div>
    </Folha>
  )
}
