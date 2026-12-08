import { Inject, Injectable } from '@nestjs/common'
import type {
  CampaignDto,
  CreateCampaignDto
} from '@/modules/campaign/application/dtos/campaign.dto'
import { toCampaignDto } from '@/modules/campaign/application/mappers/campaign.mapper'
import { normalizeCampaign } from '@/modules/campaign/application/services/normalize-campaign'
import {
  CAMPAIGN_REPOSITORY,
  type CampaignRepository
} from '@/modules/campaign/domain/repositories/campaign.repository'
import type { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

@Injectable()
export class CreateCampaignUseCase {
  constructor(
    @Inject(CAMPAIGN_REPOSITORY) private readonly campaigns: CampaignRepository
  ) {}

  async execute(
    user: UserPayload,
    dto: CreateCampaignDto,
    now: Date = new Date()
  ): Promise<CampaignDto> {
    const created = await this.campaigns.create(normalizeCampaign(dto), user.id)
    return toCampaignDto(created, now)
  }
}
