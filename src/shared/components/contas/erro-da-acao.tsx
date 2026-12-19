export type ErroDaAcaoProps = {
  erro: string | null
}

// Mensagem de erro de uma ação (`useAcao`), em vinho, logo abaixo do botão
// que a disparou. `role="alert"` para leitores de tela anunciarem na hora.
export function ErroDaAcao({ erro }: ErroDaAcaoProps) {
  if (!erro) return null

  return (
    <p role="alert" className="text-vencida mt-2 text-sm">
      {erro}
    </p>
  )
}
