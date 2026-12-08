import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import type { UUID } from 'crypto'
import type {
  CampaignDto,
  UpdateCampaignDto
} from '@/modules/campaign/application/dtos/campaign.dto'
import { toCampaignDto } from '@/modules/campaign/application/mappers/campaign.mapper'
import {
  applyExtend,
  applyShorten,
  planWindowChange
} from '@/modules/campaign/application/services/campaign-window'
import { normalizeCampaign } from '@/modules/campaign/application/services/normalize-campaign'
import {
  CAMPAIGN_REPOSITORY,
  type CampaignRepository,
  type OfferWrites
} from '@/modules/campaign/domain/repositories/campaign.repository'

const key = (o: { kind: string; id: string }) => `${o.kind}:${o.id}`

@Injectable()
export class UpdateCampaignUseCase {
  constructor(
    @Inject(CAMPAIGN_REPOSITORY) private readonly campaigns: CampaignRepository
  ) {}

  /**
   * Sem mudança de janela nem de vínculos: só reescreve a campanha. Com ela,
   * numa transação: encurtar recorta as ofertas ligadas que passariam (menos
   * `unlinkOffers`), estender acompanha só as de `extendOffers`, e oferta
   * inteiramente fora da nova janela sai do vínculo mantendo as datas.
   */
  async execute(
    id: UUID,
    dto: UpdateCampaignDto,
    now: Date = new Date()
  ): Promise<CampaignDto> {
    const current = await this.campaigns.findById(id)
    if (!current) throw new NotFoundException('Campanha não encontrada.')
    const data = normalizeCampaign(dto, current)
    const windowChanged =
      data.startsAt.getTime() !== current.startsAt.getTime() ||
      data.endsAt.getTime() !== current.endsAt.getTime()
    const unlink = new Set((dto.unlinkOffers ?? []).map(key))
    const extend = new Set((dto.extendOffers ?? []).map(key))

    if (!windowChanged && unlink.size === 0) {
      const updated = await this.campaigns.update(id, data)
      if (!updated) throw new NotFoundException('Campanha não encontrada.')
      return toCampaignDto(updated, now)
    }

    const updated = await this.campaigns.updateWithOffers(
      id,
      data,
      (offers, old): OfferWrites => {
        const plan = planWindowChange(old, offers, data)
        const rewrite: OfferWrites['rewrite'] = []
        for (const o of plan.shorten)
          if (!unlink.has(key(o)))
            rewrite.push({ offer: o, window: applyShorten(o, data) })
        for (const o of plan.extendable)
          if (extend.has(key(o)) && !unlink.has(key(o)))
            rewrite.push({ offer: o, window: applyExtend(o, old, data) })
        const toUnlink = offers.filter(
          (o) =>
            unlink.has(key(o)) || plan.outside.some((x) => key(x) === key(o))
        )
        return { rewrite, unlink: toUnlink }
      }
    )
    if (!updated) throw new NotFoundException('Campanha não encontrada.')
    return toCampaignDto(updated, now)
  }
}
