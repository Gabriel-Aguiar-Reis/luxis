import { randomUUID } from 'crypto'
import type { UUID } from 'crypto'
import { DataSource } from 'typeorm'
import {
  PromotionKind,
  PromotionStatus
} from '@/modules/promotion/domain/promotion.types'
import { CatalogTypeOrmQueryRepository } from '@/modules/catalog/infrastructure/catalog.typeorm-query.repository'
import { PricingService } from '@/modules/pricing/application/services/pricing.service'
import { PromotionTypeOrmRepository } from '@/modules/promotion/infra/promotion.typeorm.repository'
import { PromotionAdminTypeOrmRepository } from '@/modules/promotion/infra/promotion-admin.typeorm.repository'
import { createMigratedTempDb, pgEnabled } from '../helpers/migrated-temp-db'

/**
 * Repositório administrativo contra Postgres REAL (status calculado em SQL,
 * reservas, upsert de alvos):
 *   LUXIS_PG_TEMP_DB=1 DB_PORT=5433 npx jest --maxWorkers=1 promotion-admin-repository
 */
const d = pgEnabled ? describe : describe.skip

d('PromotionAdminTypeOrmRepository (Postgres real)', () => {
  let ds: DataSource
  let drop: () => Promise<void>
  let repo: PromotionAdminTypeOrmRepository
  const userId = randomUUID() as UUID
  const customerId = randomUUID()
  const categoryId = randomUUID() as UUID
  const modelId = randomUUID() as UUID
  const model2Id = randomUUID() as UUID
  const NOW = new Date('2026-12-06T12:00:00Z')
  const H = 3_600_000
  const at = (h: number) => new Date(NOW.getTime() + h * H)

  const create = (
    name: string,
    startsAt: Date,
    endsAt: Date,
    targets: {
      productModelId?: UUID | null
      categoryId?: UUID | null
      value?: string
      unitLimit?: number | null
    }[] = [{ productModelId: modelId, value: '50.00', unitLimit: 10 }],
    // categoria e catálogo todo só aceitam percentual (gatilho do banco)
    kind = targets.some((t) => !t.productModelId)
      ? PromotionKind.PERCENT_OFF
      : PromotionKind.FIXED_PRICE
  ) =>
    repo.create({
      name,
      kind,
      startsAt,
      endsAt,
      createdBy: userId,
      targets: targets.map((t) => ({
        productModelId: t.productModelId ?? null,
        categoryId: t.categoryId ?? null,
        value: t.value ?? '50.00',
        unitLimit: t.unitLimit ?? null
      }))
    })

  const item = async (targetId: string, status: string, quantity: number) => {
    const orderId = randomUUID()
    await ds.query(
      `INSERT INTO orders (id, code, customer_id, items_key, assigned_by, status)
       VALUES ($1,$2,$3,$4,'FALLBACK_ADMIN',$5)`,
      [
        orderId,
        orderId.slice(0, 6).toUpperCase(),
        customerId,
        orderId.replace(/-/g, ''),
        status
      ]
    )
    await ds.query(
      `INSERT INTO order_items (id, order_id, product_model_id, quantity, unit_price, retired_quantity, promotion_target_id)
       VALUES ($1,$2,$3,$4,50,0,$5)`,
      [randomUUID(), orderId, modelId, quantity, targetId]
    )
  }

  beforeAll(async () => {
    ;({ ds, drop } = await createMigratedTempDb([]))
    repo = new PromotionAdminTypeOrmRepository(ds)
    await ds.query(
      `INSERT INTO users (id, name, surname, phone, email, password_hash, role, residence, status, orders_opt_in)
       VALUES ($1, 'Adm', 'X', '11912345678', $2, 'x', 'ADMIN', 'Rua', 'ACTIVE', false)`,
      [userId, `${userId}@teste.local`]
    )
    await ds.query(
      `INSERT INTO categories (id, name, status) VALUES ($1,'Anéis','ACTIVE')`,
      [categoryId]
    )
    await ds.query(
      `INSERT INTO product_models (id, name, category_id, suggested_price, photo_url, slug)
       VALUES ($1,'Anel Lua',$2,100,'foto','anel-lua'), ($3,'Anel Sol',$2,80,'foto','anel-sol')`,
      [modelId, categoryId, model2Id]
    )
    await ds.query(
      `INSERT INTO customers (id, name, phone) VALUES ($1,'Cli','11912345678')`,
      [customerId]
    )
  })
  afterAll(async () => {
    await drop?.()
  })
  beforeEach(async () => {
    await ds.query(`DELETE FROM order_items`)
    await ds.query(`DELETE FROM orders`)
    await ds.query(`DELETE FROM promotions`)
  })

  it('create + findById: nomes, preço base, consumido e reservado por alvo', async () => {
    const id = await create('Outono', at(-1), at(24), [
      { productModelId: modelId, value: '50.00', unitLimit: 10 },
      { categoryId, value: '10' }
    ])
    const view = await repo.findById(id)
    expect(view).toMatchObject({
      id,
      name: 'Outono',
      kind: PromotionKind.PERCENT_OFF,
      endedAt: null,
      createdBy: userId
    })
    expect(view?.startsAt).toEqual(at(-1))
    expect(view?.endsAt).toEqual(at(24))
    const byModel = view?.targets.find((t) => t.productModelId === modelId)
    const byCat = view?.targets.find((t) => t.categoryId === categoryId)
    expect(byModel).toMatchObject({
      productModelName: 'Anel Lua',
      basePrice: '100.00',
      value: '50.00',
      unitLimit: 10,
      unitsConsumed: 0,
      reserved: 0
    })
    expect(byCat).toMatchObject({
      categoryName: 'Anéis',
      basePrice: null,
      unitLimit: null
    })
    await item(byModel?.id as string, 'NEW', 3)
    await item(byModel?.id as string, 'CONTACTED', 2)
    await item(byModel?.id as string, 'CONFIRMED', 4)
    expect(
      (await repo.findById(id))?.targets.find((t) => t.productModelId)?.reserved
    ).toBe(5)
  })

  it('findById de id inexistente devolve null', async () => {
    expect(await repo.findById(randomUUID() as UUID)).toBeNull()
  })

  it('update: nome/datas e upsert de alvos (mantém o consumido, apaga o que saiu)', async () => {
    const id = await create('A', at(5), at(30), [
      { productModelId: modelId, value: '50.00', unitLimit: 10 },
      { productModelId: model2Id, value: '40.00' }
    ])
    const [t1] = (await repo.findById(id))?.targets ?? []
    await ds.query(
      `UPDATE promotion_targets SET units_consumed = 4 WHERE id = $1`,
      [t1.id]
    )
    await repo.update(id, {
      name: 'B',
      // trocar o tipo com alvo de categoria: os alvos saem e voltam, mesmo id e consumido
      kind: PromotionKind.PERCENT_OFF,
      endsAt: at(40),
      targets: [
        {
          id: t1.id,
          productModelId: t1.productModelId,
          categoryId: null,
          value: '45.00',
          unitLimit: 20
        },
        { categoryId, productModelId: null, value: '5', unitLimit: null }
      ]
    })
    const view = await repo.findById(id)
    expect(view?.name).toBe('B')
    expect(view?.kind).toBe(PromotionKind.PERCENT_OFF)
    expect(view?.endsAt).toEqual(at(40))
    expect(view?.startsAt).toEqual(at(5))
    expect(view?.targets).toHaveLength(2)
    const kept = view?.targets.find((t) => t.id === t1.id)
    expect(kept).toMatchObject({
      value: '45.00',
      unitLimit: 20,
      unitsConsumed: 4
    })
    expect(view?.targets.some((t) => t.productModelId === model2Id)).toBe(false)
    expect(view?.targets.some((t) => t.categoryId === categoryId)).toBe(true)
  })

  it('end grava ended_at', async () => {
    const id = await create('A', at(-1), at(30))
    await repo.end(id, NOW)
    expect((await repo.findById(id))?.endedAt).toEqual(NOW)
  })

  it('encerrar tira a promoção da vitrine na hora (preço volta ao base)', async () => {
    const pricing = new PricingService(
      new CatalogTypeOrmQueryRepository(ds),
      new PromotionTypeOrmRepository(ds)
    )
    const id = await create('Vitrine', at(-1), at(30))
    const row = [{ modelId, categoryId, basePrice: '100.00' }]
    const before = (await pricing.resolveForCatalog(row, NOW)).get(modelId)
    expect(before).toMatchObject({ promotionId: id, unitPrice: '50.00' })
    await repo.end(id, NOW)
    const after = (await pricing.resolveForCatalog(row, NOW)).get(modelId)
    expect(after).toMatchObject({ promotionId: null, unitPrice: '100.00' })
  })

  it('findExistingCategoryIds devolve só as que existem', async () => {
    const ghost = randomUUID() as UUID
    expect(await repo.findExistingCategoryIds([categoryId, ghost])).toEqual([
      categoryId
    ])
    expect(await repo.findExistingCategoryIds([])).toEqual([])
  })

  describe('findPage', () => {
    let ids: Record<string, UUID>
    beforeEach(async () => {
      ids = {
        scheduled: await create('Futura 100%', at(5), at(30)),
        active: await create('Ativa', at(-5), at(30)),
        endedByDate: await create('Passada', at(-30), at(-1)),
        endedByHand: await create('Cancelada', at(-5), at(30)),
        exhausted: await create('Esgotada', at(-5), at(30), [
          { productModelId: modelId, value: '50.00', unitLimit: 2 },
          { productModelId: model2Id, value: '40.00', unitLimit: 1 }
        ]),
        partial: await create('Quase', at(-5), at(30), [
          { productModelId: modelId, value: '50.00', unitLimit: 2 },
          { productModelId: model2Id, value: '40.00', unitLimit: 1 }
        ]),
        unlimited: await create('Sem limite', at(-5), at(30), [
          { productModelId: modelId, value: '50.00', unitLimit: 2 },
          { categoryId, value: '10' }
        ])
      }
      await repo.end(ids.endedByHand, at(-1))
      await ds.query(
        `UPDATE promotion_targets SET units_consumed = unit_limit WHERE promotion_id = $1`,
        [ids.exhausted]
      )
      await ds.query(
        `UPDATE promotion_targets SET units_consumed = unit_limit WHERE promotion_id = $1 AND unit_limit = 2`,
        [ids.partial]
      )
      await ds.query(
        `UPDATE promotion_targets SET units_consumed = unit_limit WHERE promotion_id = $1 AND unit_limit = 2`,
        [ids.unlimited]
      )
    })

    const page = async (
      f: {
        status?: PromotionStatus
        q?: string
        page?: number
        limit?: number
      } = {}
    ) => repo.findPage({ page: 1, limit: 50, ...f }, NOW)
    const names = async (status?: PromotionStatus) =>
      (await page({ status })).items.map((i) => i.name).sort()

    it('sem filtro traz todas, com alvos, e total correto', async () => {
      const out = await page()
      expect(out.total).toBe(7)
      expect(out.items).toHaveLength(7)
      expect(
        out.items.find((i) => i.id === ids.exhausted)?.targets
      ).toHaveLength(2)
    })

    it('SCHEDULED, ACTIVE, ENDED e EXHAUSTED batem com o cálculo em código', async () => {
      expect(await names(PromotionStatus.SCHEDULED)).toEqual(['Futura 100%'])
      expect(await names(PromotionStatus.ENDED)).toEqual([
        'Cancelada',
        'Passada'
      ])
      expect(await names(PromotionStatus.EXHAUSTED)).toEqual(['Esgotada'])
      expect(await names(PromotionStatus.ACTIVE)).toEqual([
        'Ativa',
        'Quase',
        'Sem limite'
      ])
    })

    it('busca por nome sem diferenciar maiúsculas e sem tratar % como curinga', async () => {
      expect((await page({ q: 'ATIVA' })).items.map((i) => i.name)).toEqual([
        'Ativa'
      ])
      expect((await page({ q: '100%' })).items.map((i) => i.name)).toEqual([
        'Futura 100%'
      ])
      expect((await page({ q: '%' })).total).toBe(1)
      expect((await page({ q: '_' })).total).toBe(0)
    })

    it('combina status e q; pagina com total estável', async () => {
      expect(
        (await page({ status: PromotionStatus.ACTIVE, q: 'quase' })).items
      ).toHaveLength(1)
      const p1 = await page({ limit: 3, page: 1 })
      const p2 = await page({ limit: 3, page: 2 })
      const p3 = await page({ limit: 3, page: 3 })
      expect([p1.items.length, p2.items.length, p3.items.length]).toEqual([
        3, 3, 1
      ])
      expect(p1.total).toBe(7)
      const all = [...p1.items, ...p2.items, ...p3.items].map((i) => i.id)
      expect(new Set(all).size).toBe(7)
    })
  })
})
