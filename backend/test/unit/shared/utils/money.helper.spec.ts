import { moneyString, sumMoney } from '@/shared/common/utils/money.helper'

describe('money.helper', () => {
  it('soma valores decimais sem erro de ponto flutuante', () => {
    expect(sumMoney(['150.00', '80.50'])).toBe('230.50')
    expect(sumMoney(['0.10', '0.20'])).toBe('0.30')
  })

  it('devolve 0.00 sem valores, null ou inválidos', () => {
    expect(sumMoney([])).toBe('0.00')
    expect(sumMoney([null, undefined, 'abc'])).toBe('0.00')
  })

  it('aceita números e ignora os nulos no meio da lista', () => {
    expect(sumMoney([10, null, '5.5'])).toBe('15.50')
  })

  it('moneyString normaliza para 2 casas e devolve null para vazio', () => {
    expect(moneyString('150')).toBe('150.00')
    expect(moneyString(null)).toBeNull()
    expect(moneyString(undefined)).toBeNull()
  })
})
