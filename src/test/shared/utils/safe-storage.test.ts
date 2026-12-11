import { afterEach, describe, expect, it, vi } from 'vitest'
import { safeStorage } from '@/shared/utils/safe-storage'

describe('safeStorage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    window.localStorage.clear()
  })

  it('get devolve null quando localStorage.getItem lança', () => {
    vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new DOMException('indisponível')
    })

    expect(safeStorage.get('chave')).toBeNull()
  })

  it('set não lança quando localStorage.setItem lança', () => {
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('cota excedida')
    })

    expect(() => safeStorage.set('chave', 'valor')).not.toThrow()
  })

  it('remove não lança quando localStorage.removeItem lança', () => {
    vi.spyOn(window.localStorage, 'removeItem').mockImplementation(() => {
      throw new DOMException('indisponível')
    })

    expect(() => safeStorage.remove('chave')).not.toThrow()
  })

  it('set seguido de get devolve o valor salvo quando o localStorage funciona normalmente', () => {
    safeStorage.set('chave', 'valor')

    expect(safeStorage.get('chave')).toBe('valor')
  })

  it('get devolve null quando a chave não existe', () => {
    expect(safeStorage.get('inexistente')).toBeNull()
  })
})
