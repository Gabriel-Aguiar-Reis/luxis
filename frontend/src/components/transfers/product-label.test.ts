import { describe, expect, it } from 'vitest'
import { transferProductLabel } from '@/components/transfers/product-label'

const removed = 'Peça removida'

describe('transferProductLabel', () => {
  it('prefere o modelo', () => {
    expect(
      transferProductLabel({ modelName: 'Anel', serialNumber: 'LT-1' }, removed)
    ).toBe('Anel')
  })

  it('cai para o número de série quando o modelo foi removido', () => {
    expect(
      transferProductLabel({ modelName: null, serialNumber: 'LT-1' }, removed)
    ).toBe('LT-1')
  })

  it('usa o texto de peça removida quando não há modelo nem série', () => {
    expect(
      transferProductLabel({ modelName: null, serialNumber: '' }, removed)
    ).toBe(removed)
  })
})
