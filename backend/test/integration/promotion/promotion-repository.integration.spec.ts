import { randomUUID } from 'crypto'
import type { UUID } from 'crypto'
import { DataSource } from 'typeorm'
import { PromotionTypeOrmRepository } from '@/modules/promotion/infra/promotion.typeorm.repository'
import { createMigratedTempDb, pgEnabled } from '../helpers/migrated-temp-db'

/**
 * findCandidates/consume/release contra Postgres REAL:
 *   LUXIS_PG_TEMP_DB=1 DB_PORT=5433 npx jest --maxWorkers=1 promotion-repository.integration
 */
const d = pgEnabled ? describe : describe.skip

d('PromotionTypeOrmRepository (Postgres real)', () => {
  let ds: DataSource
  let drop: () => Promise<void>
  let repo: PromotionTypeOrmRepository
  const userId = randomUUID()
  const customerId = randomUUID()
  const categoryId = randomUUID() as UUID
  const modelId = randomUUID() as UUID
  const NOW = new Date('2026-12-06T12:00:00Z')

  const promo = async (
    startsAt: string,
    endsAt: string,
    endedAt: string | null = null,
    kind = 'FIXED_PRICE'
  ) => {
    const id = randomUUID()
    await ds.query(
      `INSERT INTO promotions (id, name, kind, starts_at, ends_at, ended_at, created_by)
       VALUES ($1,'P',$6,$2,$3,$4,$5)`,
      [
        id,
        new Date(startsAt),
        new Date(endsAt),
        endedAt && new Date(endedAt),
        userId,
        kind
      ]
    )
    return id
  }
  const target = async (promotionId: string, limit: number | null = null) => {
    const id = randomUUID() as UUID
    await ds.query(
      `INSERT INTO promotion_targets (id, promotion_id, product_model_id, value, unit_limit)
       VALUES ($1,$2,$3,50,$4)`,
      [id, promotionId, modelId, limit]
    )
    return id
  }
  const item = async (
    targetId: string,
    status: string,
    quantity: number,
    retired = 0
  ) => {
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
       VALUES ($1,$2,$3,$4,50,$5,$6)`,
      [randomUUID(), orderId, modelId, quantity, retired, targetId]
    )
  }
  const find = (models: UUID[] = [modelId], cats: UUID[] = [categoryId]) =>
    repo.findCandidates(models, cats, NOW)

  beforeAll(async () => {
    ;({ ds, drop } = await createMigratedTempDb([]))
    repo = new PromotionTypeOrmRepository(ds)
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
       VALUES ($1,'Anel',$2,100,'foto','anel')`,
      [modelId, categoryId]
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

  it('só traz promoções dentro da janela [starts_at, ends_at)', async () => {
    const ok = await promo('2026-12-06T12:00:00Z', '2026-12-07T00:00:00Z')
    await promo('2026-12-06T12:00:01Z', '2026-12-08T00:00:00Z') // futura
    await promo('2026-12-01T00:00:00Z', '2026-12-06T12:00:00Z') // fim exclusivo
    await target(ok)
    const t = (await find()).map((c) => c.promotionId)
    expect(t).toEqual([ok])
  })

  it('ignora promoção encerrada à mão (ended_at)', async () => {
    const p = await promo(
      '2026-12-01T00:00:00Z',
      '2026-12-31T00:00:00Z',
      '2026-12-05T00:00:00Z'
    )
    await target(p)
    expect(await find()).toEqual([])
  })

  it('só traz alvos do modelo, da categoria ou do catálogo todo', async () => {
    const p = await promo('2026-12-01T00:00:00Z', '2026-12-31T00:00:00Z')
    await target(p)
    const pct = await promo(
      '2026-12-01T00:00:00Z',
      '2026-12-31T00:00:00Z',
      null,
      'PERCENT_OFF'
    )
    const other = randomUUID() as UUID
    expect(await find([other], [randomUUID() as UUID])).toEqual([])
    await ds.query(
      `INSERT INTO promotion_targets (id, promotion_id, category_id, value)
       VALUES ($1,$2,$3,10)`,
      [randomUUID(), pct, categoryId]
    )
    await ds.query(
      `INSERT INTO promotion_targets (id, promotion_id, value) VALUES ($1,$2,10)`,
      [randomUUID(), pct]
    )
    expect(await find([other], [randomUUID() as UUID])).toHaveLength(1)
    expect(await find([other], [categoryId])).toHaveLength(2)
  })

  it('reserved soma só NEW/CONTACTED e desconta retired_quantity', async () => {
    const p = await promo('2026-12-01T00:00:00Z', '2026-12-31T00:00:00Z')
    const t = await target(p, 20)
    await item(t, 'NEW', 3)
    await item(t, 'CONTACTED', 4, 1)
    await item(t, 'CONFIRMED', 5)
    await item(t, 'LOST', 6)
    const [c] = await find()
    expect(c.targetId).toBe(t)
    expect(c.reserved).toBe(6)
    expect(c.unitLimit).toBe(20)
    expect(c.unitsConsumed).toBe(0)
    expect(c.value).toBe('50.00')
    expect(c.startsAt).toBeInstanceOf(Date)
  })

  it('alvo sem pedidos tem reserved 0', async () => {
    const p = await promo('2026-12-01T00:00:00Z', '2026-12-31T00:00:00Z')
    await target(p, 5)
    expect((await find())[0].reserved).toBe(0)
  })

  it('consume respeita o limite e release devolve', async () => {
    const p = await promo('2026-12-01T00:00:00Z', '2026-12-31T00:00:00Z')
    const t = await target(p, 3)
    expect(await repo.consume(undefined, t, 2)).toBe(true)
    expect(await repo.consume(undefined, t, 2)).toBe(false)
    await repo.release(undefined, t, 1)
    expect((await find())[0].unitsConsumed).toBe(1)
    await ds.transaction(async (m) => {
      expect(await repo.consume(m, t, 2)).toBe(true)
    })
    expect((await find())[0].unitsConsumed).toBe(3)
  })
})
