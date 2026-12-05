/** Como o lead chegou ao destinatário (interno: nunca sai em endpoint público). */
export enum LeadAssignedBy {
  /** A mais próxima com a peça. */
  NEAREST = 'NEAREST',
  /** Empate de distância dentro da faixa: venceu quem recebeu lead há mais tempo. */
  ROUND_ROBIN = 'ROUND_ROBIN',
  /** Ninguém no raio (ou cliente sem coordenadas): administração. */
  FALLBACK_ADMIN = 'FALLBACK_ADMIN'
}
