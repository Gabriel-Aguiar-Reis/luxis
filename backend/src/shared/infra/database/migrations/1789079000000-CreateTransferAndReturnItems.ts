import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Transferências e devoluções passam a ter decisão por peça:
 *  - novos status de registro (REJECTED, PARTIALLY_ACCEPTED), calculados;
 *  - tabelas transfer_items e return_items (PK composta registro+peça);
 *  - ownership_transfers.corrects_id: vínculo de correção a um registro feito.
 * Os registros antigos viram registros com itens (PENDING→PENDING,
 * APPROVED→ACCEPTED, FINISHED/RETURNED→DONE, CANCELLED→CANCELLED).
 * `product_id` e `product_ids` continuam existindo (KPIs e compatibilidade).
 * Nenhuma operação apaga dados. Os valores novos de enum não são usados
 * dentro desta migração (o backfill compara `status::text`).
 */
export class CreateTransferAndReturnItems1789079000000
  implements MigrationInterface
{
  name = 'CreateTransferAndReturnItems1789079000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const type of [
      'ownership_transfers_status_enum',
      'returns_status_enum'
    ]) {
      for (const value of ['REJECTED', 'PARTIALLY_ACCEPTED']) {
        await queryRunner.query(
          `ALTER TYPE "public"."${type}" ADD VALUE IF NOT EXISTS '${value}'`
        )
      }
    }

    {
      await queryRunner.query(
        `CREATE TABLE "transfer_items" (
          "transfer_id" uuid NOT NULL,
          "product_id" uuid NOT NULL,
          "status" character varying NOT NULL DEFAULT 'PENDING',
          "reason" character varying,
          "decided_by" uuid,
          "decided_at" TIMESTAMP,
          CONSTRAINT "PK_transfer_items" PRIMARY KEY ("transfer_id", "product_id"),
          CONSTRAINT "FK_transfer_items_transfer" FOREIGN KEY ("transfer_id")
            REFERENCES "ownership_transfers"("id") ON DELETE CASCADE
        )`
      )
      await queryRunner.query(
        `CREATE INDEX "IDX_transfer_items_product_id" ON "transfer_items" ("product_id")`
      )
      await queryRunner.query(
        `CREATE TABLE "return_items" (
          "return_id" uuid NOT NULL,
          "product_id" uuid NOT NULL,
          "status" character varying NOT NULL DEFAULT 'PENDING',
          "reason" character varying,
          "decided_by" uuid,
          "decided_at" TIMESTAMP,
          CONSTRAINT "PK_return_items" PRIMARY KEY ("return_id", "product_id"),
          CONSTRAINT "FK_return_items_return" FOREIGN KEY ("return_id")
            REFERENCES "returns"("id") ON DELETE CASCADE
        )`
      )
      await queryRunner.query(
        `CREATE INDEX "IDX_return_items_product_id" ON "return_items" ("product_id")`
      )
      await queryRunner.query(
        `ALTER TABLE "ownership_transfers" ADD COLUMN "corrects_id" uuid`
      )

      await queryRunner.query(
        `INSERT INTO "transfer_items" ("transfer_id", "product_id", "status")
         SELECT "id", "product_id", CASE "status"::text
           WHEN 'APPROVED' THEN 'ACCEPTED'
           WHEN 'FINISHED' THEN 'DONE'
           ELSE "status"::text END
         FROM "ownership_transfers"
         ON CONFLICT DO NOTHING`
      )
      await queryRunner.query(
        `INSERT INTO "return_items" ("return_id", "product_id", "status")
         SELECT r."id", p."product_id", CASE r."status"::text
           WHEN 'APPROVED' THEN 'ACCEPTED'
           WHEN 'RETURNED' THEN 'DONE'
           ELSE r."status"::text END
         FROM "returns" r, unnest(r."product_ids") AS p("product_id")
         ON CONFLICT DO NOTHING`
      )
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ownership_transfers" DROP COLUMN "corrects_id"`
    )
    await queryRunner.query(`DROP TABLE "return_items"`)
    await queryRunner.query(`DROP TABLE "transfer_items"`)
    // Valores de enum não são removidos (o Postgres não suporta).
  }
}
