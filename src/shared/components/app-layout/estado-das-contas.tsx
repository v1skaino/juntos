import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { GlobalLoader } from '@/shared/components/global-loader/global-loader'
import { useContas } from '@/shared/hooks/use-contas'
import { useSession } from '@/shared/hooks/use-session'

const BOTAO = 'min-h-11 w-full rounded-2xl px-6 text-[15px] font-medium'

export type EstadoDasContasProps = {
  children: ReactNode
}

// Porteiro das telas das contas: enquanto a planilha é lida mostra o
// carregamento da marca; se a primeira leitura falhar, a mensagem com
// "Tentar de novo" (`recarregar`) e duas saídas para não virar beco sem
// saída — "Trocar de planilha" (`/planilha`) e "Sair da conta" (`signOut`);
// com os dados prontos, a tela. Uma recarga
// que falha com dados já na tela não cai aqui (o `ContasProvider` mantém
// `status: 'ready'`). Só pode ser montado dentro do `ContasProvider`.
export function EstadoDasContas({ children }: EstadoDasContasProps) {
  const { status, recarregar } = useContas()
  const { signOut } = useSession()
  const navigate = useNavigate()

  if (status === 'loading') {
    return <GlobalLoader />
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <p role="alert" className="text-forte text-base">
          Não deu para carregar as contas.
        </p>
        <div className="flex w-full max-w-xs flex-col gap-2.5">
          <button
            type="button"
            onClick={() => void recarregar()}
            className={`bg-forte text-white ${BOTAO}`}
          >
            Tentar de novo
          </button>
          <button
            type="button"
            onClick={() => navigate('/planilha')}
            className={`text-forte bg-white ${BOTAO}`}
          >
            Trocar de planilha
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className={`text-forte bg-white ${BOTAO}`}
          >
            Sair da conta
          </button>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
