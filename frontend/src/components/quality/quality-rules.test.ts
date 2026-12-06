import { describe, expect, it } from 'vitest'
import {
  NON_SELLABLE_STATUSES,
  PRODUCT_STATUSES,
  SUPPLIER_OVERDUE_DAYS,
  formatDaysAtSupplier,
  isOverdue,
  isSellableStatus,
  pieceTotalCost,
  validateResolve
} from '@/lib/quality'
import { categoriesToPickerGroups } from '@/components/sales/picker-groups'
import { groupProductsByModel } from '@/components/form'

describe('dias no fornecedor', () => {
  it('atrasada só acima de 30 dias', () => {
    expect(SUPPLIER_OVERDUE_DAYS).toBe(30)
    expect(isOverdue(30)).toBe(false)
    expect(isOverdue(31)).toBe(true)
    expect(isOverdue(null)).toBe(false)
    expect(isOverdue(undefined)).toBe(false)
  })

  it('formata dias no singular e no plural, e traço quando não enviou', () => {
    expect(formatDaysAtSupplier(1)).toEqual({ key: 'days', count: 1 })
    expect(formatDaysAtSupplier(12)).toEqual({ key: 'days', count: 12 })
    expect(formatDaysAtSupplier(null)).toEqual({ key: 'notSent', count: 0 })
  })
})

describe('validateResolve', () => {
  it('reembolso exige o valor', () => {
    expect(
      validateResolve({ outcome: 'REFUNDED', refundAmount: '', unitCost: 40 })
    ).toEqual({ ok: false, error: 'refundRequired' })
  })

  it('reembolso maior que o custo da peça é recusado', () => {
    expect(
      validateResolve({
        outcome: 'REFUNDED',
        refundAmount: '40,01',
        unitCost: 40
      })
    ).toEqual({ ok: false, error: 'refundTooHigh' })
  })

  it('reembolso válido (igual ao custo, vírgula decimal) vira DTO', () => {
    expect(
      validateResolve({
        outcome: 'REFUNDED',
        refundAmount: '40,00',
        unitCost: 40
      })
    ).toEqual({ ok: true, dto: { outcome: 'REFUNDED', refundAmount: 40 } })
  })

  it('rebanho leva custo opcional e nunca negativo', () => {
    expect(
      validateResolve({ outcome: 'REBATHED', rebathCost: '', unitCost: 40 })
    ).toEqual({ ok: true, dto: { outcome: 'REBATHED' } })
    expect(
      validateResolve({ outcome: 'REBATHED', rebathCost: '7,5', unitCost: 40 })
    ).toEqual({ ok: true, dto: { outcome: 'REBATHED', rebathCost: 7.5 } })
    expect(
      validateResolve({ outcome: 'REBATHED', rebathCost: '-1', unitCost: 40 })
    ).toEqual({ ok: false, error: 'rebathInvalid' })
  })

  it('troca e sem resolução não mandam valores', () => {
    expect(
      validateResolve({
        outcome: 'EXCHANGED',
        rebathCost: '9',
        refundAmount: '9',
        unitCost: 40
      })
    ).toEqual({ ok: true, dto: { outcome: 'EXCHANGED' } })
    expect(
      validateResolve({ outcome: 'UNRESOLVED_LOSS', unitCost: 40 })
    ).toEqual({ ok: true, dto: { outcome: 'UNRESOLVED_LOSS' } })
  })
})

describe('custo por peça', () => {
  it('custo de compra mais custo com o fornecedor', () => {
    expect(pieceTotalCost(40, 7.5)).toBe(47.5)
  })
})

describe('estados fora do estoque vendável', () => {
  it('reserva, fornecedor e perda não são vendáveis', () => {
    expect(NON_SELLABLE_STATUSES).toEqual(['QUARANTINE', 'AT_SUPPLIER', 'LOST'])
    for (const status of NON_SELLABLE_STATUSES) {
      expect(isSellableStatus(status)).toBe(false)
    }
    for (const status of ['IN_STOCK', 'ASSIGNED', 'SOLD', undefined]) {
      expect(isSellableStatus(status)).toBe(true)
    }
    expect(PRODUCT_STATUSES).toHaveLength(6)
  })

  it('seletor de romaneio/devolução não oferece peça reservada', () => {
    const groups = groupProductsByModel(
      [
        { id: 'a', serialNumber: 'A', modelId: 'm', status: 'IN_STOCK' },
        { id: 'b', serialNumber: 'B', modelId: 'm', status: 'QUARANTINE' },
        { id: 'c', serialNumber: 'C', modelId: 'm', status: 'AT_SUPPLIER' },
        { id: 'd', serialNumber: 'D', modelId: 'm', status: 'LOST' }
      ],
      [{ id: 'm', name: { value: 'Modelo' } }],
      '?'
    )
    expect(groups.flatMap((g) => g.items.map((i) => i.id))).toEqual(['a'])
  })

  it('seletor de venda não oferece peça reservada', () => {
    const groups = categoriesToPickerGroups([
      {
        categoryId: 'c',
        categoryName: 'Cat',
        models: [
          {
            id: 'm',
            modelName: 'Modelo',
            products: [
              {
                id: 'a',
                serialNumber: 'A',
                salePrice: '10',
                status: 'ASSIGNED'
              },
              {
                id: 'b',
                serialNumber: 'B',
                salePrice: '10',
                status: 'QUARANTINE'
              }
            ]
          }
        ]
      }
    ] as never)
    expect(groups[0].items.map((i) => i.id)).toEqual(['a'])
  })
})
