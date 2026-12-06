import { Product } from '@/modules/product/domain/entities/product.entity'
import { ProductResponseMapper } from '@/modules/product/application/mappers/product-response.mapper'
import { SerialNumber } from '@/modules/product/domain/value-objects/serial-number.vo'
import { Currency } from '@/shared/common/value-object/currency.vo'
import { randomUUID } from 'crypto'

const product = (measured: string | null) =>
  new Product(
    randomUUID(),
    new SerialNumber('0424A-BR-BAB-001'),
    randomUUID(),
    randomUUID(),
    new Currency('10.00'),
    new Currency('30.00'),
    undefined,
    measured
  )

describe('Peso próprio da peça no DTO de peça', () => {
  it('administração recebe measuredWeightG (null quando não há)', () => {
    expect(ProductResponseMapper.toDto(product('2.350'), true)).toMatchObject({
      measuredWeightG: '2.350'
    })
    expect(
      ProductResponseMapper.toDto(product(null), true).measuredWeightG
    ).toBeNull()
  })
  it('sem o flag (revendedora) o campo nem existe', () => {
    const dto = ProductResponseMapper.toDto(product('2.350'))
    expect('measuredWeightG' in dto).toBe(false)
    expect(JSON.stringify(dto)).not.toContain('2.350')
  })
})
