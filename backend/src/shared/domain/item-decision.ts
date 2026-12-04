/**
 * Regras compartilhadas de transferências e devoluções por item: cada peça
 * tem a própria decisão e o status do registro é sempre calculado a partir
 * delas (ninguém grava o status do registro à mão).
 */
export enum ItemStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
  DONE = 'DONE'
}

/**
 * Status calculado do registro. `APPROVED` é exibido como "Aceito" e `DONE`
 * vira FINISHED (transferência) ou RETURNED (devolução) ao gravar.
 */
export enum RecordStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  PARTIALLY_ACCEPTED = 'PARTIALLY_ACCEPTED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
  DONE = 'DONE'
}

export function deriveRecordStatus(items: readonly ItemStatus[]): RecordStatus {
  if (items.length === 0) return RecordStatus.PENDING
  const has = (status: ItemStatus) => items.includes(status)
  if (has(ItemStatus.DONE)) return RecordStatus.DONE
  if (items.every((status) => status === ItemStatus.CANCELLED)) {
    return RecordStatus.CANCELLED
  }
  if (has(ItemStatus.PENDING)) return RecordStatus.PENDING
  if (!has(ItemStatus.ACCEPTED)) return RecordStatus.REJECTED
  return items.every((status) => status === ItemStatus.ACCEPTED)
    ? RecordStatus.APPROVED
    : RecordStatus.PARTIALLY_ACCEPTED
}

/** Peça ainda em aberto: pode ser decidida ou cancelada. */
export const isOpenItem = (status: ItemStatus) =>
  status === ItemStatus.PENDING || status === ItemStatus.ACCEPTED

/** Decisões que um pedido pode aplicar a uma peça. */
export type ItemDecision =
  | ItemStatus.ACCEPTED
  | ItemStatus.REJECTED
  | ItemStatus.CANCELLED

/**
 * Transições de peça: aceitar só o que está pendente; recusar e cancelar o
 * que ainda está em aberto (pendente ou aceito — quem recebeu pode perceber o
 * engano antes de a admin concluir). Recusada, cancelada e feita são
 * definitivas: a correção é um novo registro.
 */
export function canDecideItem(from: ItemStatus, to: ItemDecision): boolean {
  if (to === ItemStatus.ACCEPTED) return from === ItemStatus.PENDING
  return isOpenItem(from)
}
