import { QueryFailedError } from 'typeorm'

/** `foreign_key_violation` do Postgres (SQLSTATE 23503). */
export const PG_FOREIGN_KEY_VIOLATION = '23503'

/**
 * Violação de FK num DELETE: a linha ganhou histórico entre a checagem e o
 * apagar (janela de corrida). Os casos de uso de exclusão a traduzem em 409.
 */
export function isForeignKeyViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) return false
  return (
    (error.driverError as { code?: string } | undefined)?.code ===
    PG_FOREIGN_KEY_VIOLATION
  )
}
