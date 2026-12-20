import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigationType, useOutlet } from 'react-router-dom'
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion'

// Quanto tempo o conteúdo de saída leva para sumir antes de o novo entrar
// (igual ao `tela-sai` do `index.css`).
const SAIDA_MS = 200

type Tela = { chave: string; conteudo: ReactNode }

type Estado = {
  // tela da rota atual (o conteúdo guardado só serve para quando ela sair)
  atual: Tela
  // tela que está sumindo; enquanto existe, a nova ainda não montou
  saindo: Tela | null
}

// Envolve o `Outlet` das telas das contas e anima a troca de rota: o
// conteúdo que sai some em 0,2 s (`data-fase="saindo"`) e só então o novo
// monta (`data-fase="entrando"`); nele, cada bloco com a classe `entra` sobe
// em sequência, com atraso de `--ordem` × 80 ms (`style={{ '--ordem': n }}`).
// A troca é por caminho (`pathname`): mudar só a busca (`?x=`) não anima.
// Com "reduzir movimento" troca direto (`data-fase="parada"`). Toda troca
// também volta a página para o topo.
export function TransicaoDeTela() {
  const outlet = useOutlet()
  const { pathname } = useLocation()
  const tipoDeNavegacao = useNavigationType()
  const reduzirMovimento = useReducedMotion()
  const [estado, setEstado] = useState<Estado>({
    atual: { chave: pathname, conteudo: outlet },
    saindo: null,
  })

  // Mudou de rota: ajusta o estado já neste render (padrão do React para
  // estado derivado de props). Sai a tela que está visível agora — a que já
  // estava saindo, se a pessoa trocou de novo no meio da animação.
  let { atual, saindo } = estado
  if (pathname !== atual.chave) {
    // Toda navegação com `replace` troca direto, sem a fase de saída: o
    // redirecionamento (`<Navigate replace>`, ex.: caminho desconhecido →
    // `/resumo`) não tem o que mostrar saindo, e por isso também não anima
    // um `navigate(destino, { replace: true })` de tela (ex.: o "Salvar" de
    // um formulário que volta para a lista). A tela nova ainda entra com os
    // blocos `entra` em sequência; só não há o fade de saída da antiga.
    const direto = reduzirMovimento || tipoDeNavegacao === 'REPLACE'
    saindo = direto ? null : (saindo ?? atual)
    atual = { chave: pathname, conteudo: outlet }
    setEstado({ atual, saindo })
  }

  // Toda troca de rota volta a página para o topo (a tela nova começa do
  // começo): suave enquanto a antiga some; com "reduzir movimento", na hora.
  // Ao abrir o app (primeira rota) não mexe na rolagem.
  const rotaAnteriorRef = useRef(pathname)
  useEffect(() => {
    if (rotaAnteriorRef.current === pathname) return
    rotaAnteriorRef.current = pathname
    window.scrollTo({ top: 0, behavior: reduzirMovimento ? 'instant' : 'smooth' })
  }, [pathname, reduzirMovimento])

  useEffect(() => {
    if (!saindo) return

    const timer = window.setTimeout(() => {
      setEstado((anterior) => ({ ...anterior, saindo: null }))
    }, SAIDA_MS)

    return () => window.clearTimeout(timer)
  }, [saindo])

  const fase = reduzirMovimento ? 'parada' : saindo ? 'saindo' : 'entrando'

  return (
    <div
      key={saindo ? saindo.chave : atual.chave}
      data-testid="transicao-de-tela"
      data-fase={fase}
      className="transicao-de-tela"
    >
      {saindo ? saindo.conteudo : outlet}
    </div>
  )
}
