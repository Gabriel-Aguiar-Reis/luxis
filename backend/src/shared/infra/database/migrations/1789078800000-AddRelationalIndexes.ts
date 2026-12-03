import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddRelationalIndexes1789078800000 implements MigrationInterface {
  name = 'AddRelationalIndexes1789078800000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_sales_customer_id" ON "sales" ("customer_id")`
    )
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_sales_reseller_id_sale_date" ON "sales" ("reseller_id", "sale_date")`
    )
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_batches_supplier_id" ON "batches" ("supplier_id")`
    )
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_product_models_category_id" ON "product_models" ("category_id")`
    )
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ownership_transfers_from_reseller_id" ON "ownership_transfers" ("from_reseller_id")`
    )
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ownership_transfers_to_reseller_id" ON "ownership_transfers" ("to_reseller_id")`
    )
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_ownership_transfers_status" ON "ownership_transfers" ("status")`
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_ownership_transfers_status"`
    )
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_ownership_transfers_to_reseller_id"`
    )
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_ownership_transfers_from_reseller_id"`
    )
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_product_models_category_id"`
    )
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_batches_supplier_id"`)
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_sales_reseller_id_sale_date"`
    )
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_sales_customer_id"`)
  }
}
