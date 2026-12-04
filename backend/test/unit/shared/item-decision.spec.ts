import {
  ItemStatus,
  RecordStatus,
  deriveRecordStatus
} from '@/shared/domain/item-decision'

const S = ItemStatus
const R = RecordStatus

describe('deriveRecordStatus', () => {
  it.each([
    [[S.PENDING, S.PENDING], R.PENDING],
    [[S.PENDING, S.ACCEPTED], R.PENDING],
    [[S.PENDING, S.REJECTED], R.PENDING],
    [[S.CANCELLED, S.CANCELLED], R.CANCELLED],
    [[S.REJECTED, S.REJECTED], R.REJECTED],
    [[S.REJECTED, S.CANCELLED], R.REJECTED],
    [[S.ACCEPTED, S.ACCEPTED], R.APPROVED],
    [[S.ACCEPTED, S.CANCELLED], R.PARTIALLY_ACCEPTED],
    [[S.ACCEPTED, S.REJECTED], R.PARTIALLY_ACCEPTED],
    [[S.ACCEPTED, S.REJECTED, S.CANCELLED], R.PARTIALLY_ACCEPTED],
    [[S.DONE, S.REJECTED], R.DONE],
    [[S.DONE, S.DONE], R.DONE],
    [[S.DONE, S.PENDING], R.DONE]
  ])('%j → %s', (items, expected) => {
    expect(deriveRecordStatus(items)).toBe(expected)
  })

  it('sem itens permanece pendente', () => {
    expect(deriveRecordStatus([])).toBe(R.PENDING)
  })
})
