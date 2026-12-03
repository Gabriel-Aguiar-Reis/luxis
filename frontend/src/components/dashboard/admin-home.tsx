'use client'

import { useTranslations } from 'next-intl'
import {
  ArrowLeftRight,
  Box,
  CircleHelp,
  ShoppingBag,
  Truck,
  Undo2
} from 'lucide-react'
import { AdminDashboard } from '@/components/dashboard/admin-dashboard'
import { GettingStartedButton } from '@/components/dashboard/getting-started-button'
import { HeaderActions } from '@/components/layout/page-shell'
import { Button } from '@/components/ui/button'
import { Link } from '@/lib/i18n/navigation'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'

/**
 * Início da área /home. A administradora vê o painel com números e o
 * checklist "Primeiros passos" (botão no cabeçalho). O suporte não tem acesso aos KPIs (o backend
 * nega), então vê atalhos para o que pode consultar.
 */
export function AdminHome() {
  const role = useAuthStore((state) => state.user?.role)
  const t = useTranslations('GettingStarted')
  const tShipments = useTranslations('Admin-Shipments')
  const tSales = useTranslations('Admin-Sales')
  const tReturns = useTranslations('Admin-Returns')
  const tTransfers = useTranslations('Admin-Transfers')
  const tProducts = useTranslations('Admin-Products')

  if (!role) return null

  if (!can(role, 'read', 'adminKpi')) {
    const shortcuts = [
      { href: '/home/products', label: tProducts('title'), icon: Box },
      { href: '/home/shipments', label: tShipments('title'), icon: Truck },
      { href: '/home/sales', label: tSales('title'), icon: ShoppingBag },
      { href: '/home/returns', label: tReturns('title'), icon: Undo2 },
      {
        href: '/home/transfers',
        label: tTransfers('title'),
        icon: ArrowLeftRight
      }
    ]
    return (
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-3 md:p-4">
        <section className="bg-kpi text-kpi-foreground border-kpi-border mx-auto max-w-3xl rounded-2xl border p-4">
          <h2 className="text-sm font-semibold">{t('assistantTitle')}</h2>
          <p className="text-kpi-muted text-xs">{t('assistantDescription')}</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {shortcuts.map((shortcut) => (
              <Button
                key={shortcut.href}
                asChild
                variant="outline"
                className="justify-start"
              >
                <Link href={shortcut.href as '/home'}>
                  <shortcut.icon />
                  <span className="truncate">{shortcut.label}</span>
                </Link>
              </Button>
            ))}
            <Button asChild className="justify-start">
              <Link href="/home/help">
                <CircleHelp />
                <span className="truncate">{t('assistantHelp')}</span>
              </Link>
            </Button>
          </div>
        </section>
      </div>
    )
  }

  return (
    <>
      <HeaderActions>
        <GettingStartedButton />
      </HeaderActions>
      <AdminDashboard />
    </>
  )
}
