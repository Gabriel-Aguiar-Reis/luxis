import type { ComboboxOption } from './form-combobox'
import { readValue } from './product-picker'

type UserLike = {
  id: string
  role?: string
  name?: unknown
  surname?: unknown
  email?: unknown
}

/** Revendedoras como opções de combobox ("Nome Sobrenome", e-mail embaixo). */
export function resellerOptions(
  users: UserLike[] | undefined
): ComboboxOption[] {
  return (users ?? [])
    .filter((u) => u.role === 'RESELLER')
    .map((u) => ({
      value: u.id,
      label:
        [readValue(u.name), readValue(u.surname)].filter(Boolean).join(' ') ||
        u.id,
      description: readValue(u.email) || undefined
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
}
