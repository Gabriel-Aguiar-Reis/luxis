'use client'

import { useState } from 'react'
import { Bell, CheckCheck, Eye } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { AttentionArea } from '@/components/dashboard/attention'
import { NotificationList } from '@/components/notifications/notification-list'
import {
  useHomeView,
  useNotificationMarks
} from '@/components/notifications/notification-store'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { useAttention } from '@/hooks/use-attention'
import { Link } from '@/lib/i18n/navigation'
import { cn } from '@/lib/utils'

/** Notificações da área com as marcas de lida/dispensada da usuária. */
export function useNotificationCenter(area: AttentionArea) {
  const attention = useAttention(area)
  const marks = useNotificationMarks(
    `${area}:${attention.ctx.userId ?? 'anon'}`,
    attention.notifications,
    attention.isComplete
  )
  return { ...attention, ...marks }
}

type Center = ReturnType<typeof useNotificationCenter>

function Toolbar({ center }: { center: Center }) {
  const t = useTranslations('Notifications')
  return (
    <div className="flex flex-wrap items-center gap-1">
      {center.unread.length > 0 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-muted-foreground h-10 md:h-8"
          onClick={() => center.markRead(center.unread)}
        >
          <CheckCheck />
          {t('markAllRead')}
        </Button>
      )}
      {center.dismissedCount > 0 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-muted-foreground h-10 md:h-8"
          onClick={center.restoreDismissed}
        >
          <Eye />
          {t('restore', { count: center.dismissedCount })}
        </Button>
      )}
    </div>
  )
}

function ListSkeleton() {
  const t = useTranslations('Notifications')
  return (
    <div className="flex flex-col gap-2" aria-busy aria-label={t('loading')}>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-3 p-2.5">
          <Skeleton className="size-9 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Sino do cabeçalho: contador de novas e o painel com as notificações. */
export function NotificationBell({ area }: { area: AttentionArea }) {
  const t = useTranslations('Notifications')
  const center = useNotificationCenter(area)
  const [, setHomeView] = useHomeView()
  const [open, setOpen] = useState(false)
  const unread = center.unread.length
  const hasUrgent = center.unread.some((n) => n.tone === 'urgent')
  const home = area === 'admin' ? '/home' : '/my-space'

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground relative size-10 md:size-8"
          aria-label={
            unread > 0 ? t('bellUnread', { count: unread }) : t('bell')
          }
          data-tour="notifications"
        >
          <Bell />
          {unread > 0 && (
            <span
              aria-hidden
              className={cn(
                'ring-background absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold tabular-nums ring-2 md:top-0 md:right-0',
                hasUrgent
                  ? 'bg-destructive text-white'
                  : 'bg-primary text-primary-foreground'
              )}
            >
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="flex max-h-[min(70svh,560px)] w-[min(92vw,400px)] flex-col gap-0 overflow-hidden p-0"
      >
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
          <p className="text-sm font-semibold">{t('title')}</p>
          <Toolbar center={center} />
        </div>
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-2">
          {!center.isReady ? (
            <ListSkeleton />
          ) : (
            <NotificationList
              area={area}
              notifications={center.visible}
              isRead={center.isRead}
              onOpen={(n) => {
                center.markRead([n])
                setOpen(false)
              }}
              onMarkRead={(n) => center.markRead([n])}
              onDismiss={(n) => center.dismiss([n])}
            />
          )}
        </div>
        <div className="border-t p-1.5">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-10 w-full md:h-8"
          >
            <Link
              href={home}
              onClick={() => {
                setHomeView('notifications')
                setOpen(false)
              }}
            >
              {t('seeAll')}
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** As mesmas notificações em página inteira (visualização da tela inicial). */
export function NotificationsPanel({
  area,
  onNavigate
}: {
  area: AttentionArea
  onNavigate?: () => void
}) {
  const center = useNotificationCenter(area)
  return (
    <div className="flex flex-col gap-3">
      <div className="mx-auto flex min-h-10 w-full max-w-4xl items-center justify-end">
        <Toolbar center={center} />
      </div>
      {!center.isReady ? (
        <ListSkeleton />
      ) : (
        <NotificationList
          variant="page"
          area={area}
          notifications={center.visible}
          isRead={center.isRead}
          onOpen={(n) => {
            center.markRead([n])
            onNavigate?.()
          }}
          onMarkRead={(n) => center.markRead([n])}
          onDismiss={(n) => center.dismiss([n])}
        />
      )}
    </div>
  )
}
