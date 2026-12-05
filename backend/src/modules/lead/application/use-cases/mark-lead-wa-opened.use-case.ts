import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import { CustomerRepository } from '@/modules/customer/domain/repositories/customer.repository'
import {
  LEAD_REPOSITORY,
  LeadRepository
} from '@/modules/lead/domain/repositories/lead.repository'
import { LEAD_CODE_ALPHABET } from '@/modules/lead/domain/services/lead-code'
import { CustomerPrincipal } from '@/shared/infra/auth/customer/customer-principal'

const CODE_PATTERN = new RegExp(`^[${LEAD_CODE_ALPHABET}]{6}$`)

@Injectable()
export class MarkLeadWaOpenedUseCase {
  constructor(
    @Inject('CustomerRepository')
    private readonly customers: CustomerRepository,
    @Inject(LEAD_REPOSITORY)
    private readonly leads: LeadRepository
  ) {}

  /** Marca que a cliente abriu o WhatsApp; só a dona do lead (senão 404). */
  async execute(principal: CustomerPrincipal, code: string): Promise<void> {
    const normalized = code.trim().toUpperCase()
    if (!CODE_PATTERN.test(normalized)) throw this.notFound()
    const customer = await this.customers.findByCognitoSub(principal.sub)
    if (!customer) throw this.notFound()
    const ok = await this.leads.markWaOpened(
      normalized,
      customer.id,
      new Date()
    )
    if (!ok) throw this.notFound()
  }

  private notFound() {
    return new NotFoundException('Lead not found')
  }
}
