/** Andamento do lead. EXPIRED só é atribuído pela rotina de retenção. */
export enum LeadStatus {
  NEW = 'NEW',
  CONTACTED = 'CONTACTED',
  SOLD = 'SOLD',
  LOST = 'LOST',
  EXPIRED = 'EXPIRED'
}
