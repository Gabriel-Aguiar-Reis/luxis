import { ConflictException, Injectable } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import { randomUUID, type UUID } from 'crypto'
import type { DataSource, EntityManager } from 'typeorm'
import type {
  CampaignWrite,
  HeaderMode,
  HeroSide
} from '@/modules/campaign/domain/campaign.types'
import { Campaign } from '@/modules/campaign/domain/entities/campaign.entity'
import type {
  CampaignPageFilter,
  CampaignRepository
} from '@/modules/campaign/domain/repositories/campaign.repository'
import { likeTerm } from '@/shared/infra/persistence/typeorm/page-helpers'

interface RawCampaign {
  id: string
  slug: string
  name: string
  starts_at: Date
  ends_at: Date
  palette: string
  header_mode: string
  title: string | null
  subtitle: string | null
  button_label: string | null
  hero_side: string | null
  desktop_image_url: string | null
  desktop_focus_x: number
  desktop_focus_y: number
  mobile_image_url: string | null
  mobile_focus_x: number
  mobile_focus_y: number
  home_title: string | null
  home_text: string | null
  home_desktop_image_url: string | null
  home_mobile_image_url: string | null
  archived_at: Date | null
  created_by: string
  created_at: Date
}

const toDomain = (r: RawCampaign): Campaign =>
  new Campaign(
    r.id as UUID,
    r.slug,
    r.name,
    r.starts_at,
    r.ends_at,
    r.palette,
    r.header_mode as HeaderMode,
    r.title,
    r.subtitle,
    r.button_label,
    r.hero_side as HeroSide | null,
    r.desktop_image_url,
    r.desktop_focus_x,
    r.desktop_focus_y,
    r.mobile_image_url,
    r.mobile_focus_x,
    r.mobile_focus_y,
    r.home_title,
    r.home_text,
    r.home_desktop_image_url,
    r.home_mobile_image_url,
    r.archived_at,
    r.created_by as UUID,
    r.created_at
  )

/** Mesmo estado de `computeCampaignStatus`, em SQL. $1 = agora. */
const STATUS_SQL = `CASE
  WHEN c.ends_at <= $1 THEN 'ENDED'
  WHEN c.starts_at > $1 THEN 'SCHEDULED'
  ELSE 'ACTIVE'
END`

/** `UPDATE ... RETURNING` no driver do TypeORM devolve `[linhas, contagem]`; INSERT/SELECT devolvem só as linhas. */
const firstRow = (result: unknown[]): RawCampaign | undefined => {
  const rows = Array.isArray(result[0]) ? result[0] : result
  return (rows as RawCampaign[])[0]
}

const slugify = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'campanha'

const WRITE_COLUMNS = `name, starts_at, ends_at, palette, header_mode, title, subtitle, button_label, hero_side,
  desktop_image_url, desktop_focus_x, desktop_focus_y, mobile_image_url, mobile_focus_x, mobile_focus_y,
  home_title, home_text, home_desktop_image_url, home_mobile_image_url`

const writeParams = (d: CampaignWrite) => [
  d.name,
  d.startsAt,
  d.endsAt,
  d.palette,
  d.headerMode,
  d.title,
  d.subtitle,
  d.buttonLabel,
  d.heroSide,
  d.desktopImageUrl,
  d.desktopFocusX,
  d.desktopFocusY,
  d.mobileImageUrl,
  d.mobileFocusX,
  d.mobileFocusY,
  d.homeTitle,
  d.homeText,
  d.homeDesktopImageUrl,
  d.homeMobileImageUrl
]

@Injectable()
export class CampaignTypeOrmRepository implements CampaignRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /** Trava de transação: serializa gravações de janela (evita duas ativas por corrida). */
  private async lockWindows(em: EntityManager): Promise<void> {
    await em.query(`SELECT pg_advisory_xact_lock(hashtext('campaigns:window'))`)
  }

  private async assertNoOverlap(
    em: EntityManager,
    startsAt: Date,
    endsAt: Date,
    excludeId: string | null
  ): Promise<void> {
    const rows: { id: string; name: string }[] = await em.query(
      `SELECT id, name FROM campaigns
        WHERE archived_at IS NULL AND starts_at < $2 AND ends_at > $1
          AND ($3::uuid IS NULL OR id <> $3::uuid)
        ORDER BY starts_at LIMIT 1`,
      [startsAt, endsAt, excludeId]
    )
    if (rows[0]) {
      throw new ConflictException({
        statusCode: 409,
        code: 'CAMPAIGN_OVERLAP',
        message: `A janela cruza a da campanha "${rows[0].name}".`,
        id: rows[0].id,
        name: rows[0].name
      })
    }
  }

  private async uniqueSlug(em: EntityManager, name: string): Promise<string> {
    const base = slugify(name)
    for (let n = 1; ; n++) {
      const slug = n === 1 ? base : `${base}-${n}`
      const hit = await em.query(`SELECT 1 FROM campaigns WHERE slug = $1`, [
        slug
      ])
      if (hit.length === 0) return slug
    }
  }

  async create(data: CampaignWrite, createdBy: UUID): Promise<Campaign> {
    return this.dataSource.transaction(async (em) => {
      await this.lockWindows(em)
      await this.assertNoOverlap(em, data.startsAt, data.endsAt, null)
      const slug = await this.uniqueSlug(em, data.name)
      const params = writeParams(data)
      const placeholders = params.map((_, i) => `$${i + 4}`).join(', ')
      const rows: RawCampaign[] = await em.query(
        `INSERT INTO campaigns (id, slug, created_by, ${WRITE_COLUMNS})
         VALUES ($1, $2, $3, ${placeholders}) RETURNING *`,
        [randomUUID(), slug, createdBy, ...params]
      )
      return toDomain(rows[0])
    })
  }

  async update(id: UUID, data: CampaignWrite): Promise<Campaign | null> {
    return this.dataSource.transaction(async (em) => {
      await this.lockWindows(em)
      const exists = await em.query(`SELECT 1 FROM campaigns WHERE id = $1`, [
        id
      ])
      if (exists.length === 0) return null
      const archived = await em.query(
        `SELECT 1 FROM campaigns WHERE id = $1 AND archived_at IS NOT NULL`,
        [id]
      )
      // arquivada não participa da regra de janela única
      if (archived.length === 0) {
        await this.assertNoOverlap(em, data.startsAt, data.endsAt, id)
      }
      const params = writeParams(data)
      const sets = WRITE_COLUMNS.split(',')
        .map((c, i) => `${c.trim()} = $${i + 2}`)
        .join(', ')
      const row = firstRow(
        await em.query(
          `UPDATE campaigns SET ${sets} WHERE id = $1 RETURNING *`,
          [id, ...params]
        )
      )
      return row ? toDomain(row) : null
    })
  }

  async findById(id: UUID): Promise<Campaign | null> {
    const rows: RawCampaign[] = await this.dataSource.query(
      `SELECT * FROM campaigns WHERE id = $1`,
      [id]
    )
    return rows[0] ? toDomain(rows[0]) : null
  }

  async findPage(
    filter: CampaignPageFilter,
    now: Date
  ): Promise<{ items: Campaign[]; total: number }> {
    const where: string[] = [
      filter.archived ? 'c.archived_at IS NOT NULL' : 'c.archived_at IS NULL'
    ]
    const params: unknown[] = []
    if (filter.status) {
      params.push(now, filter.status)
      where.push(`(${STATUS_SQL}) = $2`)
    }
    if (filter.q) {
      params.push(likeTerm(filter.q))
      where.push(`c.name ILIKE $${params.length} ESCAPE '\\'`)
    }
    const clause = where.join(' AND ')
    const totalRows: { n: string }[] = await this.dataSource.query(
      `SELECT count(*) AS n FROM campaigns c WHERE ${clause}`,
      params
    )
    const rows: RawCampaign[] = await this.dataSource.query(
      `SELECT c.* FROM campaigns c WHERE ${clause}
        ORDER BY c.starts_at DESC, c.id
        LIMIT ${Number(filter.limit)} OFFSET ${(filter.page - 1) * filter.limit}`,
      params
    )
    return { items: rows.map(toDomain), total: Number(totalRows[0].n) }
  }

  async archive(id: UUID, now: Date): Promise<Campaign | null> {
    const row = firstRow(
      await this.dataSource.query(
        `UPDATE campaigns SET archived_at = COALESCE(archived_at, $2) WHERE id = $1 RETURNING *`,
        [id, now]
      )
    )
    return row ? toDomain(row) : null
  }
}
