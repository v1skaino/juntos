import { useLocation, useNavigate } from 'react-router-dom'

// Volta para quem abriu o formulário: o `voltarPara` do `state` da rota, ou a
// tela anterior do histórico; aberto direto (sem histórico), vai para
// `padrao`.
export function useVoltar(padrao: string): () => void {
  const navigate = useNavigate()
  const location = useLocation()
  const voltarPara = (location.state as { voltarPara?: string } | null)?.voltarPara

  return () => {
    if (voltarPara) navigate(voltarPara, { replace: true })
    else if (location.key !== 'default') navigate(-1)
    else navigate(padrao, { replace: true })
  }
}
