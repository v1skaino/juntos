import { useCena } from '@/shared/hooks/use-cena'

// Provisória: a tela do Resumo chega na Task 4. Existe já para ser a tela
// inicial das rotas das contas (fallback com planilha ativa).
export function ResumoPage() {
  useCena('topo')

  return (
    <main className="px-[22px] pt-[18px]">
      <h1 className="entra text-xl font-semibold text-white">Resumo</h1>
    </main>
  )
}
