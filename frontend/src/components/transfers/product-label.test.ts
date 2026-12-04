import { describe, expect, it } from 'vitest'
import {
  piecesSummary,
  piecesValue,
  transferProductLabel
} from '@/components/transfers/product-label'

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

const piece = (
  overrides: Partial<Parameters<typeof piecesValue>[0][number]>
) => ({
  modelName: 'Anel',
  serialNumber: 'LT-1',
  salePrice: '100.00',
  status: 'PENDING',
  ...overrides
})

describe('piecesSummary', () => {
  it('mostra a primeira peça viva e quantas vêm junto', () => {
    expect(
      piecesSummary(
        [
          piece({ status: 'REJECTED', modelName: 'Brinco' }),
          piece({ modelName: 'Colar' }),
          piece({ modelName: 'Pulseira', status: 'ACCEPTED' })
        ],
        removed
      )
    ).toEqual({ label: 'Colar', extra: 1 })
  })

  it('sem peças vivas, mostra a primeira mesmo recusada', () => {
    expect(
      piecesSummary(
        [piece({ status: 'CANCELLED', modelName: 'Brinco' })],
        removed
      )
    ).toEqual({ label: 'Brinco', extra: 0 })
  })

  it('sem peças, usa o texto de peça removida', () => {
    expect(piecesSummary([], removed)).toEqual({ label: removed, extra: 0 })
  })
})

describe('piecesValue', () => {
  it('soma só as peças vivas e trata preço ausente como zero', () => {
    expect(
      piecesValue([
        piece({ salePrice: '100.00' }),
        piece({ salePrice: '50.50', status: 'DONE' }),
        piece({ salePrice: '70.00', status: 'REJECTED' }),
        piece({ salePrice: null })
      ])
    ).toBe(150.5)
  })
})
