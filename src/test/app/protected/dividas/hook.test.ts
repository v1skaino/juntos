import { describe, expect, it } from 'vitest'
import { chaveDaDivida, lerChave } from '@/app/protected/dividas/hook'

describe('lerChave', () => {
  it('lê pessoa de fora (id) + sentido + credor (e-mail)', () => {
    expect(lerChave('a1b2-c3:devemos:lucas.v@x.com')).toEqual({
      pessoaId: 'a1b2-c3',
      sentido: 'devemos',
      credor: 'lucas.v@x.com',
    })
  })

  it('lê pessoa do casal (e-mail) que deve para o outro', () => {
    expect(lerChave('lucas@x.com:devem:yasmin@x.com')).toEqual({
      pessoaId: 'lucas@x.com',
      sentido: 'devem',
      credor: 'yasmin@x.com',
    })
  })

  it('separa pelo sentido mesmo com ":" na pessoa ou no credor', () => {
    expect(lerChave('id:com:dois:devem:yasmin@x.com')).toEqual({
      pessoaId: 'id:com:dois',
      sentido: 'devem',
      credor: 'yasmin@x.com',
    })
    expect(lerChave('p-1:devemos:a:b@x.com')).toEqual({
      pessoaId: 'p-1',
      sentido: 'devemos',
      credor: 'a:b@x.com',
    })
  })

  it('volta a chave montada por chaveDaDivida', () => {
    const conta = { pessoaId: 'p-1', sentido: 'devem' as const, credor: 'y@x.com' }
    expect(lerChave(decodeURIComponent(chaveDaDivida(conta)))).toEqual(conta)
  })

  it('chave sem sentido válido não vale', () => {
    expect(lerChave(undefined)).toBeNull()
    expect(lerChave('p-1:outra:y@x.com')).toBeNull()
    expect(lerChave(':devem:y@x.com')).toBeNull()
    expect(lerChave('p-1:devem:')).toBeNull()
  })
})
