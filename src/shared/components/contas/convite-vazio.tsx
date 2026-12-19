export type ConviteVazioProps = {
  texto: string
  rotuloBotao: string
  onLancar(): void
}

// Estado vazio de uma tela (planilha nova, sem nada cadastrado ainda):
// nunca tela em branco nem erro, sempre um convite para lançar.
export function ConviteVazio({ texto, rotuloBotao, onLancar }: ConviteVazioProps) {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
      <p className="text-texto-secundario text-sm">{texto}</p>
      <button
        type="button"
        onClick={onLancar}
        className="bg-forte min-h-11 rounded-2xl px-5 font-medium text-white"
      >
        {rotuloBotao}
      </button>
    </div>
  )
}
