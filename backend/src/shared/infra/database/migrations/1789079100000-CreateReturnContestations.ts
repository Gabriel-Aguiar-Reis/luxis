import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Contestação de devolução: a revendedora registra um motivo curto sobre uma
 * devolução já feita (RETURNED) e a administradora resolve numa fila. A
 * contestação não mexe em estoque nem edita a devolução original.
 */
export class CreateReturnContestations1789079100000
  implements MigrationInterface
{
  name = 'CreateReturnContestations1789079100000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "return_contestations" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "return_id" uuid NOT NULL,
        "reseller_id" uuid NOT NULL,
        "reason" character varying NOT NULL,
        "status" character varying NOT NULL DEFAULT 'OPEN',
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "resolved_at" TIMESTAMP,
        "resolved_by" uuid,
        "resolution_note" character varying,
        CONSTRAINT "PK_return_contestations" PRIMARY KEY ("id"),
        CONSTRAINT "FK_return_contestations_return" FOREIGN KEY ("return_id")
          REFERENCES "returns"("id") ON DELETE CASCADE
      )`
    )
    await queryRunner.query(
      `CREATE INDEX "IDX_return_contestations_return_id" ON "return_contestations" ("return_id")`
    )
    await queryRunner.query(
      `CREATE INDEX "IDX_return_contestations_status" ON "return_contestations" ("status")`
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "return_contestations"`)
  }
}
