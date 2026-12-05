import { randomInt } from 'crypto'

/** Sem 0/O, 1/I e L: o código é lido e digitado por pessoas no WhatsApp. */
export const LEAD_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const LEAD_CODE_LENGTH = 6

/** Código curto do lead; o sorteador é injetável para teste. */
export function generateLeadCode(
  random: (max: number) => number = (max) => randomInt(max)
): string {
  let code = ''
  for (let i = 0; i < LEAD_CODE_LENGTH; i++) {
    code += LEAD_CODE_ALPHABET[random(LEAD_CODE_ALPHABET.length)]
  }
  return code
}
