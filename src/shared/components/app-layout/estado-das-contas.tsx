import type { ReactNode } from 'react'
import { GlobalLoader } from '@/shared/components/global-loader/global-loader'
import { useContas } from '@/shared/hooks/use-contas'

export type EstadoDasContasProps = {
  children: ReactNode
}

// Porteiro das telas das contas: enquanto a planilha é lida mostra o
// carregamento da marca; se a primeira leitura falhar, a mensagem com
// "Tentar de novo" (`recarregar`); com os dados prontos, a tela. Uma recarga
// que falha com dados já na tela não cai aqui (o `ContasProvider` mantém
// `status: 'ready'`). Só pode ser montado dentro do `ContasProvider`.
export function EstadoDasContas({ children }: EstadoDasContasProps) {
  const { status, recarregar } = useContas()

  if (status === 'loading') {
    return <GlobalLoader />
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <p role="alert" className="text-forte text-base">
          Não deu para carregar as contas.
        </p>
        <button
          type="button"
          onClick={() => void recarregar()}
          className="bg-forte min-h-11 rounded-2xl px-6 text-[15px] font-medium text-white"
        >
          Tentar de novo
        </button>
      </div>
    )
  }

  return <>{children}</>
}
