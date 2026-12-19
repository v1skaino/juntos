import { createContext } from 'react'
import type { Tema } from '@/shared/domain/contas/types'

export type TemaContextValue = {
  // tema aplicado agora (o salvo da pessoa logada, ou o recém-escolhido)
  tema: Tema
  // aplica na hora e salva na planilha; se salvar falhar, volta ao anterior
  // e repassa o erro para a tela mostrar
  escolher(tema: Tema): Promise<void>
}

// Separado de `tema-provider.tsx` só para esse arquivo não exportar nada além
// do componente (evita o aviso do `react-refresh/only-export-components`).
export const TemaContext = createContext<TemaContextValue | null>(null)
