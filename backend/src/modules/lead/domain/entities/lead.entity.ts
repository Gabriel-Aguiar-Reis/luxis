import { UUID } from 'crypto'
import { LeadAssignedBy } from '@/modules/lead/domain/enums/lead-assigned-by.enum'
import { LeadStatus } from '@/modules/lead/domain/enums/lead-status.enum'

/**
 * Lead: pedido de contato de uma cliente do site por uma peça (modelo).
 * `resellerId` nulo = atendido pela administração. Também é o sujeito CASL
 * `Lead` (a revendedora só lê/atualiza os próprios). `distanceKm` é interna:
 * nenhum DTO de resposta a expõe.
 */
export class Lead {
  constructor(
    public readonly id: UUID,
    public readonly code: string,
    public readonly customerId: UUID,
    public readonly productModelId: UUID,
    public readonly resellerId: UUID | null,
    public readonly assignedBy: LeadAssignedBy,
    public readonly distanceKm: number | null,
    public readonly status: LeadStatus,
    public readonly waOpenedAt: Date | null,
    public readonly contactedAt: Date | null,
    public readonly createdAt: Date,
    public readonly updatedAt: Date
  ) {}
}
