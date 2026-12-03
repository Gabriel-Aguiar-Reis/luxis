'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Check, Circle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Link } from '@/lib/i18n/navigation'
import { useGetBatches } from '@/hooks/use-batches'
import { useGetModels } from '@/hooks/use-product-models'
import { useGetSales } from '@/hooks/use-sales'
import { useGetShipments } from '@/hooks/use-shipments'
import { useGetSuppliers } from '@/hooks/use-suppliers'
import { useGetUsers } from '@/hooks/use-users'

const DISMISS_KEY = 'luxis-getting-started-dismissed'

type ChecklistItem = {
  key: 'supplier' | 'model' | 'batch' | 'reseller' | 'shipment' | 'sale'
  done: boolean
  href: string
}

/**
 * "Primeiros passos" da administradora. O checklist é derivado das listas que
 * o app já carrega (sem chamadas extras) e some quando tudo estiver feito ou
 * quando ela dispensar.
 */
export function GettingStartedCard() {
  const t = useTranslations('GettingStarted')
  const [dismissed, setDismissed] = useState(true)

  const suppliers = useGetSuppliers()
  const models = useGetModels()
  const batches = useGetBatches()
  const users = useGetUsers()
  const shipments = useGetShipments()
  const sales = useGetSales()

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === 'true')
    } catch {
      setDismissed(false)
    }
  }, [])

  const queries = [suppliers, models, batches, users, shipments, sales]
  // Só mostra depois de ter todos os dados, para o checklist não piscar.
  const ready = queries.every((q) => q.isSuccess)
  if (dismissed || !ready) return null

  const items: ChecklistItem[] = [
    {
      key: 'supplier',
      done: (suppliers.data?.length ?? 0) > 0,
      href: '/home/suppliers'
    },
    {
      key: 'model',
      done: (models.data?.length ?? 0) > 0,
      href: '/home/batches/create'
    },
    {
      key: 'batch',
      done: (batches.data?.length ?? 0) > 0,
      href: '/home/batches'
    },
    {
      key: 'reseller',
      done:
        users.data?.some(
          (user) => user.role === 'RESELLER' && user.status === 'ACTIVE'
        ) ?? false,
      href: '/home/users'
    },
    {
      key: 'shipment',
      done: shipments.data?.some((s) => s.status === 'DELIVERED') ?? false,
      href: '/home/shipments'
    },
    {
      key: 'sale',
      done:
        sales.data?.some(
          (sale) => sale.status !== 'PENDING' && sale.status !== 'CANCELLED'
        ) ?? false,
      href: '/home/sales'
    }
  ]

  const doneCount = items.filter((item) => item.done).length
  if (doneCount === items.length) return null

  const nextKey = items.find((item) => !item.done)?.key

  const handleDismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, 'true')
    } catch {
      // sem localStorage: some só nesta sessão
    }
    setDismissed(true)
  }

  return (
    <Card className="mx-4">
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>{t('description')}</CardDescription>
        <CardAction>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11"
            onClick={handleDismiss}
            aria-label={t('dismissLabel')}
            title={t('dismiss')}
          >
            <X className="size-4" />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <p className="text-muted-foreground text-sm">
            {t('progress', { done: doneCount, total: items.length })}
          </p>
          <Progress
            value={(doneCount / items.length) * 100}
            className="h-2"
            aria-label={t('progress', { done: doneCount, total: items.length })}
          />
        </div>
        <ol className="space-y-2">
          {items.map((item) => (
            <li
              key={item.key}
              className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                {item.done ? (
                  <Check
                    className="mt-0.5 size-5 shrink-0 text-green-600"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="text-muted-foreground mt-0.5 size-5 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <p
                    className={`text-sm font-medium ${
                      item.done ? 'text-muted-foreground line-through' : ''
                    }`}
                  >
                    {t(`items.${item.key}.title`)}
                    {item.done && (
                      <span className="sr-only"> ({t('doneBadge')})</span>
                    )}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {t(`items.${item.key}.description`)}
                  </p>
                </div>
              </div>
              {!item.done && (
                <Button
                  asChild
                  size="sm"
                  variant={item.key === nextKey ? 'default' : 'outline'}
                  className="min-h-11 w-full sm:w-auto"
                >
                  <Link href={item.href as '/home'}>
                    {t(`items.${item.key}.action`)}
                  </Link>
                </Button>
              )}
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  )
}
