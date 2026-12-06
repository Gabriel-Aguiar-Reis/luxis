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

/**
 * URL do WhatsApp com a mensagem pronta. O texto leva só o nome da peça e o
 * código do pedido: nenhum dado pessoal da cliente.
 */
export function buildWaUrl(
  number: string,
  productName: string,
  code: string
): string {
  const text = `Olá! Tenho interesse na peça *${productName}* (código ${code}). Pedido feito pelo site.`
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`
}
