import { UUID } from 'crypto'
import { Column, Entity, ForeignKey, Index, PrimaryColumn } from 'typeorm'
import { CustomerPortfolioTypeOrmEntity } from '@/shared/infra/persistence/typeorm/customer-portfolio/customer-portfolio.typeorm.entity'
import { CustomerTypeOrmEntity } from '@/shared/infra/persistence/typeorm/customer/customer.typeorm.entity'

@Entity('customer_portfolio_customers')
@Index('IDX_customer_portfolio_customers_customer_id', ['customerId'])
export class CustomerPortfolioCustomerTypeOrmEntity {
  @ForeignKey(() => CustomerPortfolioTypeOrmEntity, {
    name: 'FK_customer_portfolio_customers_portfolio',
    onDelete: 'CASCADE'
  })
  @PrimaryColumn('uuid', { name: 'portfolio_id' })
  portfolioId: UUID

  @ForeignKey(() => CustomerTypeOrmEntity, {
    name: 'FK_customer_portfolio_customers_customer',
    onDelete: 'CASCADE'
  })
  @PrimaryColumn('uuid', { name: 'customer_id' })
  customerId: UUID

  @Column('timestamp', { name: 'assigned_at', default: () => 'now()' })
  assignedAt: Date
}
