import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Corrige divergências reais entre as entidades e o schema criado pelas
 * migrações anteriores (detectadas com `migration:generate --dryrun`):
 *  - sales_status_enum não tinha o valor PENDING (venda pendente quebrava);
 *  - batches.arrival_date era `date` e a entidade usa `timestamp`;
 *  - returns.reseller_id era varchar e a entidade usa uuid;
 *  - password_reset_requests.id sem default uuid_generate_v4().
 * Nenhuma operação apaga dados.
 */
export class AlignSchemaWithEntities1789078900000
  implements MigrationInterface
{
  name = 'AlignSchemaWithEntities1789078900000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."sales_status_enum" ADD VALUE IF NOT EXISTS 'PENDING'`
    )
    await queryRunner.query(
      `ALTER TABLE "batches" ALTER COLUMN "arrival_date" TYPE TIMESTAMP USING "arrival_date"::timestamp`
    )
    await queryRunner.query(
      `ALTER TABLE "batches" ALTER COLUMN "arrival_date" SET DEFAULT now()`
    )
    await queryRunner.query(
      `ALTER TABLE "returns" ALTER COLUMN "reseller_id" TYPE uuid USING "reseller_id"::uuid`
    )
    await queryRunner.query(
      `ALTER TABLE "password_reset_requests" ALTER COLUMN "id" SET DEFAULT uuid_generate_v4()`
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "password_reset_requests" ALTER COLUMN "id" DROP DEFAULT`
    )
    await queryRunner.query(
      `ALTER TABLE "returns" ALTER COLUMN "reseller_id" TYPE character varying USING "reseller_id"::text`
    )
    await queryRunner.query(
      `ALTER TABLE "batches" ALTER COLUMN "arrival_date" DROP DEFAULT`
    )
    await queryRunner.query(
      `ALTER TABLE "batches" ALTER COLUMN "arrival_date" TYPE date USING "arrival_date"::date`
    )
    // Valores de enum do Postgres não podem ser removidos: PENDING permanece.
  }
}
