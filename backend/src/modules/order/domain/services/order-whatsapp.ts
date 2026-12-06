import {
  cleanPhoneNumber,
  isValidPhoneLength
} from '@/shared/common/utils/phone.helper'

/**
 * Telefone cadastrado → dígitos com DDI 55 (formato do wa.me). Devolve null
 * quando inválido (10-11 dígitos ganham o 55; 12-13 precisam começar com 55).
 */
export function normalizeWhatsapp(
  phone: string | null | undefined
): string | null {
  if (!phone) return null
  const digits = cleanPhoneNumber(phone)
  if (!isValidPhoneLength(digits)) return null
  if (digits.length <= 11) return `55${digits}`
  return digits.startsWith('55') ? digits : null
}

/** Itens que aparecem por nome na mensagem; o resto vira "e mais N". */
const MAX_LISTED_ITEMS = 5

/**
 * URL do WhatsApp com a mensagem pronta. O texto leva só o código do pedido e
 * "Nx Nome" por item (sem preço nem dado pessoal da cliente).
 */
export function buildWaUrl(
  number: string,
  lines: { name: string; quantity: number }[],
  code: string
): string {
  const listed = lines
    .slice(0, MAX_LISTED_ITEMS)
    .map((l) => `${l.quantity}x ${l.name}`)
  const extra = lines.length - MAX_LISTED_ITEMS
  if (extra > 0) listed.push(`e mais ${extra}`)
  const text = `Olá! Tenho interesse nestas peças (código ${code}):\n${listed.join('\n')}\nPedido feito pelo site.`
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`
}
