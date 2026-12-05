import { UUID } from 'crypto'
import { Customer } from '@/modules/customer/domain/entities/customer.entity'
import { CustomerStatus } from '@/modules/customer/domain/enums/customer-status.enum'
import { Name } from '@/modules/user/domain/value-objects/name.vo'
import { PhoneNumber } from '@/modules/user/domain/value-objects/phone-number.vo'

/** Nome que fica na linha de quem apagou a conta (ADR-4c). */
export const ANONYMIZED_NAME = 'Cliente removida'
/**
 * `customers.phone` é NOT NULL (não há migração nesta tarefa): o "telefone
 * nulo" do ADR vira este valor neutro, que passa no VO de telefone.
 */
export const ANONYMIZED_PHONE = '00000000000'

/**
 * Cliente anonimizada como o domínio a enxerga. O nome "Cliente removida" não
 * passa na validação do `Name` (minúscula depois do primeiro termo), por isso
 * é montado sem validar: o valor é constante e nunca vem de entrada externa.
 */
export function anonymizedCustomer(id: UUID): Customer {
  const name = Object.assign(Object.create(Name.prototype), {
    value: ANONYMIZED_NAME
  }) as Name
  return new Customer(id, name, new PhoneNumber(ANONYMIZED_PHONE), {
    status: CustomerStatus.DELETED
  })
}
