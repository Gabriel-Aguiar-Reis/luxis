import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * `conferred_at` passa a ser nulo até o PUT do item trazer dado de conferência
 * (peso médio, milésimos, metal ou laudo). Só pesar uma peça cria a linha (cópia
 * do combinado) sem marcar o item como conferido.
 */
export class MakeBatchItemConferredAtNullable1789081400000
  implements MigrationInterface
{
  name = 'MakeBatchItemConferredAtNullable1789081400000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "batch_item_specs" ALTER COLUMN "conferred_at" DROP NOT NULL`
    )
    await queryRunner.query(
      `ALTER TABLE "batch_item_specs" ALTER COLUMN "conferred_at" DROP DEFAULT`
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "batch_item_specs" SET "conferred_at" = "updated_at" WHERE "conferred_at" IS NULL`
    )
    await queryRunner.query(
      `ALTER TABLE "batch_item_specs" ALTER COLUMN "conferred_at" SET DEFAULT now()`
    )
    await queryRunner.query(
      `ALTER TABLE "batch_item_specs" ALTER COLUMN "conferred_at" SET NOT NULL`
    )
  }
}
