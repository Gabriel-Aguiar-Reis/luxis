import { BadRequestException, ForbiddenException } from '@nestjs/common'
import { UUID } from 'crypto'
import { decideItems } from '@/shared/domain/decide-items'
import { ItemStatus } from '@/shared/domain/item-decision'
import { Role } from '@/modules/user/domain/enums/user-role.enum'

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}` as UUID
const [P1, P2, P3] = [id(1), id(2), id(3)]
const CREATOR = id(7)
const RECEIVER = id(8)
const parties = { creatorId: CREATOR, receiverId: RECEIVER }
const admin = { id: id(9), role: Role.ADMIN }
const creator = { id: CREATOR, role: Role.RESELLER }
const receiver = { id: RECEIVER, role: Role.RESELLER }
const stranger = { id: id(6), role: Role.RESELLER }
const now = new Date('2026-12-04T12:00:00Z')

const items = (...statuses: ItemStatus[]) =>
  statuses.map((status, index) => ({
    productId: [P1, P2, P3][index],
    status,
    reason: null as string | null,
    decidedBy: null as UUID | null,
    decidedAt: null as Date | null
  }))

describe('decideItems', () => {
  it('admin aceita só algumas peças e as demais seguem pendentes', () => {
    const result = decideItems(
      items(ItemStatus.PENDING, ItemStatus.PENDING),
      [{ productId: P1, status: ItemStatus.ACCEPTED }],
      admin,
      parties,
      now
    )
    expect(result.map((item) => item.status)).toEqual([
      ItemStatus.ACCEPTED,
      ItemStatus.PENDING
    ])
    expect(result[0]).toMatchObject({ decidedBy: admin.id, decidedAt: now })
  })

  it('guarda o motivo da recusa e não altera a lista original', () => {
    const original = items(ItemStatus.PENDING)
    const result = decideItems(
      original,
      [{ productId: P1, status: ItemStatus.REJECTED, reason: 'não era essa' }],
      receiver,
      parties,
      now
    )
    expect(result[0]).toMatchObject({
      status: ItemStatus.REJECTED,
      reason: 'não era essa'
    })
    expect(original[0].status).toBe(ItemStatus.PENDING)
  })

  it('recebedora só recusa: não aceita nem cancela', () => {
    for (const status of [ItemStatus.ACCEPTED, ItemStatus.CANCELLED] as const) {
      expect(() =>
        decideItems(
          items(ItemStatus.PENDING),
          [{ productId: P1, status }],
          receiver,
          parties,
          now
        )
      ).toThrow(ForbiddenException)
    }
  })

  it('criadora só cancela: não aceita nem recusa', () => {
    for (const status of [ItemStatus.ACCEPTED, ItemStatus.REJECTED] as const) {
      expect(() =>
        decideItems(
          items(ItemStatus.PENDING),
          [{ productId: P1, status }],
          creator,
          parties,
          now
        )
      ).toThrow(ForbiddenException)
    }
    const result = decideItems(
      items(ItemStatus.ACCEPTED),
      [{ productId: P1, status: ItemStatus.CANCELLED }],
      creator,
      parties,
      now
    )
    expect(result[0].status).toBe(ItemStatus.CANCELLED)
  })

  it('quem não faz parte do registro não decide nada', () => {
    expect(() =>
      decideItems(
        items(ItemStatus.PENDING),
        [{ productId: P1, status: ItemStatus.CANCELLED }],
        stranger,
        parties,
        now
      )
    ).toThrow(ForbiddenException)
  })

  it('devolução não tem recebedora: a revendedora criadora só cancela', () => {
    expect(() =>
      decideItems(
        items(ItemStatus.PENDING),
        [{ productId: P1, status: ItemStatus.REJECTED }],
        creator,
        { creatorId: CREATOR },
        now
      )
    ).toThrow(ForbiddenException)
  })

  it.each([ItemStatus.REJECTED, ItemStatus.CANCELLED, ItemStatus.DONE])(
    'peça %s é definitiva',
    (status) => {
      expect(() =>
        decideItems(
          items(status),
          [{ productId: P1, status: ItemStatus.ACCEPTED }],
          admin,
          parties,
          now
        )
      ).toThrow(BadRequestException)
    }
  )

  it('peça já aceita pode ser recusada, mas não aceita de novo', () => {
    const accepted = items(ItemStatus.ACCEPTED)
    expect(
      decideItems(
        accepted,
        [{ productId: P1, status: ItemStatus.REJECTED }],
        receiver,
        parties,
        now
      )[0].status
    ).toBe(ItemStatus.REJECTED)
    expect(() =>
      decideItems(
        accepted,
        [{ productId: P1, status: ItemStatus.ACCEPTED }],
        admin,
        parties,
        now
      )
    ).toThrow(BadRequestException)
  })

  it('peça que não é do registro é recusada e nada é aplicado', () => {
    const original = items(ItemStatus.PENDING)
    expect(() =>
      decideItems(
        original,
        [
          { productId: P1, status: ItemStatus.ACCEPTED },
          { productId: P3, status: ItemStatus.ACCEPTED }
        ],
        admin,
        parties,
        now
      )
    ).toThrow(BadRequestException)
    expect(original[0].status).toBe(ItemStatus.PENDING)
  })

  it('suporte só lê: não decide', () => {
    expect(() =>
      decideItems(
        items(ItemStatus.PENDING),
        [{ productId: P1, status: ItemStatus.ACCEPTED }],
        { id: id(5), role: Role.ASSISTANT },
        parties,
        now
      )
    ).toThrow(ForbiddenException)
  })
})
