'use client'

import type { ComponentProps } from 'react'
import { Button } from '../ui/Button'
import { useCatalogScope } from './CatalogScopeProvider'

type ScopedButtonProps = Omit<
  Extract<ComponentProps<typeof Button>, { href: string }>,
  'asChild'
>

// Botão-link que respeita o escopo da visita (utilizável em componente de servidor).
export function ScopedButton({ href, ...props }: ScopedButtonProps) {
  const scope = useCatalogScope()
  return <Button {...props} href={scope.href(href)} />
}
