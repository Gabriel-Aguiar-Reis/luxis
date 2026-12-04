'use client'

import { Bell, LayoutGrid } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  type AttentionArea,
  attentionSignals
} from '@/components/dashboard/attention'
import { QuickAccessGrid } from '@/components/dashboard/quick-access'
import {
  NotificationsPanel,
  useNotificationCenter
} from '@/components/notifications/notification-center'
import { useHomeView } from '@/components/notifications/notification-store'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useAttention } from '@/hooks/use-attention'
import { useAuthStore } from '@/stores/use-auth-store'

/**
 * Tela inicial: acesso rápido às telas (com o que precisa de atenção no
 * topo) ou, na outra visualização, a central de notificações em página
 * inteira.
 */
export function HomeView({ area }: { area: AttentionArea }) {
  const t = useTranslations('QuickAccess')
  const name = useAuthStore((state) => state.user?.name)
  const [view, setView] = useHomeView()
  const attention = useAttention(area, { extended: true })
  const center = useNotificationCenter(area)

  const signals = Object.values(
    attentionSignals(attention.counts, attention.ctx)
  ).flat()
  const pending = signals
    .filter((s) => s.tone === 'urgent' || s.tone === 'action')
    .reduce((acc, s) => acc + s.value, 0)
  const firstName = name?.trim().split(/\s+/)[0]
  const unread = center.unread.length

  return (
    <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-3 md:gap-5 md:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight md:text-2xl">
              {firstName
                ? t('greeting', { name: firstName })
                : t('greetingFallback')}
            </h2>
            <p className="text-muted-foreground text-sm">
              {attention.isReady
                ? pending > 0
                  ? t('summaryPending', { count: pending })
                  : t('summaryClear')
                : ' '}
            </p>
          </div>
          <ToggleGroup
            type="single"
            variant="outline"
            value={view}
            onValueChange={(value) =>
              value && setView(value as 'quick' | 'notifications')
            }
            aria-label={t('views.label')}
            className="w-full sm:w-auto"
          >
            <ToggleGroupItem
              value="quick"
              className="h-10 flex-1 gap-2 px-3 sm:flex-none"
            >
              <LayoutGrid />
              {t('views.quickAccess')}
            </ToggleGroupItem>
            <ToggleGroupItem
              value="notifications"
              className="h-10 flex-1 gap-2 px-3 sm:flex-none"
            >
              <Bell />
              {t('views.notifications')}
              {unread > 0 && (
                <span className="bg-primary text-primary-foreground rounded-full px-1.5 text-[10px] leading-4 font-semibold tabular-nums">
                  {unread}
                </span>
              )}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        {view === 'notifications' ? (
          <NotificationsPanel area={area} />
        ) : (
          <QuickAccessGrid area={area} attention={attention} />
        )}
      </div>
    </div>
  )
}
