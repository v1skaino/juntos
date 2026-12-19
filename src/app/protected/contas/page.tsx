import { useCena } from '@/shared/hooks/use-cena'

// Provisória: a lista de contas chega na task da tela de Contas.
export function ContasPage() {
  useCena('topo')

  return (
    <main className="px-[22px] pt-[18px]">
      <h1 className="entra text-xl font-semibold text-white">Contas</h1>
    </main>
  )
}
