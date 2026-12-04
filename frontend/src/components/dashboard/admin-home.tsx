'use client'

import { GettingStartedButton } from '@/components/dashboard/getting-started-button'
import { HomeView } from '@/components/dashboard/home-view'
import { HeaderActions } from '@/components/layout/page-shell'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'

/**
 * Início da área /home: acesso rápido às telas e central de notificações.
 * A administradora também vê o checklist "Primeiros passos" no cabeçalho
 * (o suporte não cadastra, então não faz sentido para ele).
 */
export function AdminHome() {
  const role = useAuthStore((state) => state.user?.role)
  if (!role) return null

  return (
    <>
      {can(role, 'create', 'supplier') && (
        <HeaderActions>
          <GettingStartedButton />
        </HeaderActions>
      )}
      <HomeView area="admin" />
    </>
  )
}
