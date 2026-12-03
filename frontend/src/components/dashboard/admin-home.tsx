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
import { GettingStartedCard } from '@/components/dashboard/getting-started-card'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Link } from '@/lib/i18n/navigation'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'

/**
 * Início da área /home. A administradora vê o painel com números e o
 * checklist "Primeiros passos". O suporte não tem acesso aos KPIs (o backend
 * nega), então vê atalhos para o que pode consultar.
 */
export function AdminHome() {
  const role = useAuthStore((state) => state.user?.role)
  const t = useTranslations('GettingStarted')
  const tCommon = useTranslations('Common')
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
      <div className="flex-1 space-y-4 p-4">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {tCommon('Dashboard')}
        </h2>
        <Card>
          <CardHeader>
            <CardTitle>{t('assistantTitle')}</CardTitle>
            <CardDescription>{t('assistantDescription')}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {shortcuts.map((shortcut) => (
              <Button
                key={shortcut.href}
                asChild
                variant="outline"
                className="min-h-11 justify-start"
              >
                <Link href={shortcut.href as '/home'}>
                  <shortcut.icon className="mr-2 size-4" />
                  {shortcut.label}
                </Link>
              </Button>
            ))}
            <Button asChild className="min-h-11 justify-start">
              <Link href="/home/help">
                <CircleHelp className="mr-2 size-4" />
                {t('assistantHelp')}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <>
      <GettingStartedCard />
      <AdminDashboard />
    </>
  )
}
