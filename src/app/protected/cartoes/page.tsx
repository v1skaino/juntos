import { useCena } from '@/shared/hooks/use-cena'

// Provisória: a lista de cartões chega na task da tela de Cartões.
export function CartoesPage() {
  useCena('topo')

  return (
    <main className="px-[22px] pt-[18px]">
      <h1 className="entra text-xl font-semibold text-white">Cartões</h1>
    </main>
  )
}
