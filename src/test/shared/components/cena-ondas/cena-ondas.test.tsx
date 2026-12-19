import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CenaOndas } from '@/shared/components/cena-ondas/cena-ondas'
import type { Pose } from '@/shared/components/cena-ondas/poses'
import { CenaProvider } from '@/shared/contexts/cena/cena-provider'
import { useCena } from '@/shared/hooks/use-cena'

function Pagina({ pose }: { pose: Pose }) {
  useCena(pose)
  return null
}

function Cena({ pose }: { pose: Pose }) {
  return (
    <CenaProvider>
      <CenaOndas />
      <Pagina pose={pose} />
    </CenaProvider>
  )
}

function camadas(container: HTMLElement): SVGGElement[] {
  return Array.from(container.querySelectorAll<SVGGElement>('[data-camada]'))
}

function transforms(container: HTMLElement): string[] {
  return camadas(container).map((camada) => camada.style.transform)
}

// matchMedia controlável: `mudar` troca a preferência e avisa quem escuta.
function mockReduzirMovimento(ligadoInicial: boolean) {
  let ligado = ligadoInicial
  const ouvintes = new Set<() => void>()

  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string): MediaQueryList =>
      ({
        matches: ligado && query.includes('prefers-reduced-motion: reduce'),
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: (_tipo: string, ouvinte: () => void) => ouvintes.add(ouvinte),
        removeEventListener: (_tipo: string, ouvinte: () => void) => ouvintes.delete(ouvinte),
        dispatchEvent: () => false,
      }) as unknown as MediaQueryList,
  )

  return {
    mudar(novo: boolean) {
      ligado = novo
      act(() => ouvintes.forEach((ouvinte) => ouvinte()))
    },
  }
}

function estilosAnimados(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll<SVGElement>('g, path'))
    .map((elemento) => elemento.getAttribute('style') ?? '')
    .filter((estilo) => /transition|animation/.test(estilo))
}

function aberturas(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll<SVGGElement>('[data-abertura]')).map(
    (g) => g.style.animationName,
  )
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('CenaOndas', () => {
  it('cena aplica a pose declarada pela página', () => {
    const { container } = render(<Cena pose="topo" />)

    expect(transforms(container)).toEqual([
      'translateY(-195px)',
      'translateY(-280px)',
      'translateY(-360px)',
      'translateY(-420px)',
    ])
  })

  it('trocar de pose duas vezes seguidas termina na última', () => {
    const { container, rerender } = render(<Cena pose="login" />)

    rerender(<Cena pose="acesso" />)
    rerender(<Cena pose="ajustes" />)

    expect(transforms(container)).toEqual([
      'translateY(-160px)',
      'translateY(-245px)',
      'translateY(-312px)',
      'translateY(-355px)',
    ])
  })

  it('ondas sobem com a mais clara primeiro e descem com a mais escura primeiro', () => {
    const { container, rerender } = render(<Cena pose="acesso" />)

    rerender(<Cena pose="topo" />)
    expect(camadas(container).map((camada) => camada.style.transitionDelay)).toEqual([
      '240ms',
      '160ms',
      '80ms',
      '0ms',
    ])

    rerender(<Cena pose="ajustes" />)
    expect(camadas(container).map((camada) => camada.style.transitionDelay)).toEqual([
      '0ms',
      '60ms',
      '120ms',
      '180ms',
    ])
    expect(camadas(container)[0].style.transitionDuration).toBe('1s')
  })

  it('login como primeira pose abre com as ondas subindo da base', () => {
    const { container } = render(<Cena pose="login" />)

    const aberturas = Array.from(container.querySelectorAll<SVGGElement>('[data-abertura]'))

    expect(aberturas.map((g) => g.style.animationName)).toEqual([
      'ondas-sobe',
      'ondas-sobe',
      'ondas-sobe',
      'ondas-sobe',
    ])
    expect(aberturas.map((g) => g.style.animationDelay)).toEqual(['0.05s', '0.2s', '0.35s', '0.5s'])
  })

  it('outra pose como primeira não tem abertura', () => {
    const { container } = render(<Cena pose="acesso" />)

    const aberturas = container.querySelectorAll<SVGGElement>('[data-abertura]')

    expect(aberturas).toHaveLength(4)
    aberturas.forEach((g) => {
      expect(g.style.animationName).toBe('')
    })
  })

  it('ondas derivam sem parar, alternando o sentido', () => {
    const { container } = render(<Cena pose="acesso" />)

    const ondas = Array.from(container.querySelectorAll<SVGPathElement>('path'))

    expect(ondas.map((onda) => onda.style.animationName)).toEqual([
      'ondas-deriva',
      'ondas-deriva-inversa',
      'ondas-deriva',
      'ondas-deriva-inversa',
    ])
    expect(ondas.map((onda) => onda.style.animationDuration)).toEqual(['16s', '20s', '22s', '24s'])
    expect(ondas[0].style.animationIterationCount).toBe('infinite')
  })

  it('com reduzir movimento não há transição nem deriva', () => {
    mockReduzirMovimento(true)

    const { container, rerender } = render(<Cena pose="login" />)
    rerender(<Cena pose="topo" />)

    expect(transforms(container)[3]).toBe('translateY(-420px)')
    container.querySelectorAll<SVGElement>('g, path').forEach((elemento) => {
      const estilo = elemento.getAttribute('style') ?? ''
      expect(estilo).not.toMatch(/transition|animation/)
    })
  })

  it('ligar reduzir movimento com o app aberto para transição e deriva', () => {
    const preferencia = mockReduzirMovimento(false)

    const { container } = render(<Cena pose="acesso" />)
    expect(estilosAnimados(container)).not.toHaveLength(0)

    preferencia.mudar(true)

    expect(estilosAnimados(container)).toHaveLength(0)
  })

  it('abertura acaba depois que as ondas sobem e não se repete', () => {
    vi.useFakeTimers()
    const preferencia = mockReduzirMovimento(false)

    const { container } = render(<Cena pose="login" />)
    expect(aberturas(container)).toEqual(Array(4).fill('ondas-sobe'))

    act(() => vi.advanceTimersByTime(2000))
    expect(aberturas(container)).toEqual(Array(4).fill(''))

    preferencia.mudar(true)
    preferencia.mudar(false)
    expect(aberturas(container)).toEqual(Array(4).fill(''))
  })

  it('trocar de pose encerra a abertura', () => {
    const { container, rerender } = render(<Cena pose="login" />)

    rerender(<Cena pose="acesso" />)
    rerender(<Cena pose="login" />)

    expect(aberturas(container)).toEqual(Array(4).fill(''))
  })

  it('fundo coral e ondas cobrem as sobras da tela em qualquer proporção', () => {
    const { container } = render(<Cena pose="login" />)

    const svg = container.querySelector('svg')
    const rect = container.querySelector('rect')

    expect(svg).toHaveAttribute('preserveAspectRatio', 'xMidYMid meet')
    expect(rect).toHaveAttribute('x', '-3400')
    expect(rect).toHaveAttribute('y', '-1500')
    expect(rect).toHaveAttribute('width', String(3740 + 3400))
    expect(rect).toHaveAttribute('height', '3000')
    container.querySelectorAll('path').forEach((onda) => {
      expect(onda.getAttribute('d')).toMatch(/^M-1700 .* L2040 1500 L-1700 1500 Z$/)
    })
  })

  it('as camadas da cena usam var(--color-onda-N)', () => {
    const { container } = render(<Cena pose="topo" />)

    const rect = container.querySelector('rect')
    const ondas = Array.from(container.querySelectorAll('path'))

    expect(rect?.style.fill).toBe('var(--color-onda-1)')
    expect(ondas.map((onda) => onda.style.fill)).toEqual([
      'var(--color-onda-2)',
      'var(--color-onda-3)',
      'var(--color-onda-4)',
      'var(--color-fundo)',
    ])
    // nenhum hex fixo: a cor vem só do tema ativo
    for (const elemento of [rect, ...ondas]) {
      expect(elemento?.getAttribute('fill')).toBeNull()
      expect(elemento?.getAttribute('style') ?? '').not.toMatch(/#[0-9a-f]{3,8}/i)
    }
  })

  it('trocar de tema anima a cor das camadas, menos com reduzir movimento', () => {
    const { container, unmount } = render(<Cena pose="topo" />)

    const elementos = () => [
      container.querySelector('rect'),
      ...Array.from(container.querySelectorAll('path')),
    ]
    for (const elemento of elementos()) {
      expect(elemento?.getAttribute('style')).toMatch(/transition: fill 0?\.6s/)
    }
    unmount()

    mockReduzirMovimento(true)
    const reduzido = render(<Cena pose="topo" />)
    reduzido.container.querySelectorAll('rect, path').forEach((elemento) => {
      expect(elemento.getAttribute('style') ?? '').not.toMatch(/transition/)
    })
  })

  it('cena é decorativa e não intercepta toques', () => {
    const { container } = render(<Cena pose="login" />)

    const svg = container.querySelector('svg')

    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveClass('pointer-events-none')
  })

  it('sem pose declarada a cena não aparece', () => {
    const { container } = render(
      <CenaProvider>
        <CenaOndas />
      </CenaProvider>,
    )

    expect(container.querySelector('svg')).toBeNull()
  })
})
