// Formatação leve de telefone BR (substitui google-libphonenumber nas listas).
function digitsOnly(raw: string) {
  return (raw ?? '').replace(/\D/g, '')
}

function nationalDigits(raw: string) {
  const digits = digitsOnly(raw)
  return digits.length > 11 && digits.startsWith('55')
    ? digits.slice(2)
    : digits
}

export function formatBrPhone(raw: string) {
  const digits = nationalDigits(raw)

  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  }
  return raw
}

export function phoneTelHref(raw: string) {
  const digits = nationalDigits(raw)
  return digits ? `tel:+55${digits}` : undefined
}

export function phoneWhatsappHref(raw: string) {
  const digits = nationalDigits(raw)
  return digits ? `https://wa.me/55${digits}` : undefined
}
