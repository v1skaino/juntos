import { useContext, useEffect } from 'react'
import type { Pose } from '@/shared/components/cena-ondas/poses'
import { CenaContext } from '@/shared/contexts/cena/context'

// A página declara a pose das ondas ao montar (e quando a pose muda). A pose
// não volta ao desmontar: a próxima página declara a sua e a cena anima de uma
// para a outra. Fora do `CenaProvider` (ex.: página testada isolada) não faz
// nada — a cena é só decoração.
export function useCena(pose: Pose): void {
  const setPose = useContext(CenaContext)?.setPose

  useEffect(() => {
    setPose?.(pose)
  }, [pose, setPose])
}
