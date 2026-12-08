import type { UUID } from 'crypto'
import type { Campaign } from '@/modules/campaign/domain/entities/campaign.entity'
import type {
  CampaignStatus,
  CampaignWrite
} from '@/modules/campaign/domain/campaign.types'

export const CAMPAIGN_REPOSITORY = Symbol('CAMPAIGN_REPOSITORY')

export interface CampaignPageFilter {
  status?: CampaignStatus
  /** true = só arquivadas; false/undefined = só não arquivadas */
  archived?: boolean
  q?: string
  page: number
  limit: number
}

export interface CampaignRepository {
  /**
   * Grava dentro de transação com trava consultiva: se a janela cruzar a de
   * outra campanha não arquivada, lança 409 `CAMPAIGN_OVERLAP` com `{ id, name }`.
   */
  create(data: CampaignWrite, createdBy: UUID): Promise<Campaign>
  update(id: UUID, data: CampaignWrite): Promise<Campaign | null>
  findById(id: UUID): Promise<Campaign | null>
  findPage(
    filter: CampaignPageFilter,
    now: Date
  ): Promise<{ items: Campaign[]; total: number }>
  archive(id: UUID, now: Date): Promise<Campaign | null>
}
