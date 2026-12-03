'use client'

import { useEffect } from 'react'
import { useRouter } from '@/lib/i18n/navigation'
import { useAuthStore } from '@/stores/use-auth-store'
import { notifySessionExpired } from '@/lib/session-feedback'
import { isAdminAreaRole } from '@/lib/permissions'

/**
 * Igual ao AuthSessionSync, mas aceita os dois papéis da área /home
 * (ADMIN e ASSISTANT/Suporte).
 */
export function AdminAreaSessionSync() {
  const router = useRouter()
  const { hydrated, isAuthenticated, logout, user, verify } = useAuthStore()
  const redirectTo = '/admin-login'

  useEffect(() => {
    if (!hydrated) {
      return
    }

    if (isAdminAreaRole(user?.role) && user?.status === 'ACTIVE') {
      return
    }

    let isCancelled = false

    void verify()
      .then((result) => {
        if (isCancelled) {
          return
        }

        if (
          !result.user ||
          !isAdminAreaRole(result.user.role) ||
          result.user.status !== 'ACTIVE'
        ) {
          logout()
          router.replace(redirectTo)
        }
      })
      .catch(() => {
        if (isCancelled) {
          return
        }

        if (user || isAuthenticated) {
          notifySessionExpired()
        }

        router.replace(redirectTo)
      })

    return () => {
      isCancelled = true
    }
  }, [hydrated, isAuthenticated, logout, router, user, verify])

  return null
}
