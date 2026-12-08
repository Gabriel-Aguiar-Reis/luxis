import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import type { UUID } from 'crypto'
import type {
  CampaignDto,
  UpdateCampaignDto
} from '@/modules/campaign/application/dtos/campaign.dto'
import { toCampaignDto } from '@/modules/campaign/application/mappers/campaign.mapper'
import { normalizeCampaign } from '@/modules/campaign/application/services/normalize-campaign'
import {
  CAMPAIGN_REPOSITORY,
  type CampaignRepository
} from '@/modules/campaign/domain/repositories/campaign.repository'

@Injectable()
export class UpdateCampaignUseCase {
  constructor(
    @Inject(CAMPAIGN_REPOSITORY) private readonly campaigns: CampaignRepository
  ) {}

  /** Estender/encurtar com ofertas ligadas entra na Task 3 (este caminho só reescreve a campanha). */
  async execute(
    id: UUID,
    dto: UpdateCampaignDto,
    now: Date = new Date()
  ): Promise<CampaignDto> {
    const current = await this.campaigns.findById(id)
    if (!current) throw new NotFoundException('Campanha não encontrada.')
    const updated = await this.campaigns.update(
      id,
      normalizeCampaign(dto, current)
    )
    if (!updated) throw new NotFoundException('Campanha não encontrada.')
    return toCampaignDto(updated, now)
  }
}
