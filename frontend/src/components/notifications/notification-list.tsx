'use client'

import { Bell, Check, PartyPopper, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type {
  AppNotification,
  AttentionArea
} from '@/components/dashboard/attention'
import { TONE_DOT } from '@/components/dashboard/attention-ui'
import { PAGE_INDEX } from '@/components/layout/page-index'
import { Button } from '@/components/ui/button'
import { Link } from '@/lib/i18n/navigation'
import { useFormatters } from '@/lib/use-formatters'
import { cn } from '@/lib/utils'

const GROUPS = ['urgent', 'action', 'info'] as const

const ICON_TONE: Record<AppNotification['tone'], string> = {
  urgent: 'bg-destructive/12 text-destructive',
  action: 'bg-kpi-accent-soft text-kpi-accent',
  info: 'bg-muted text-muted-foreground'
}

type ListProps = {
  area: AttentionArea
  notifications: AppNotification[]
  isRead: (n: AppNotification) => boolean
  onOpen: (n: AppNotification) => void
  onMarkRead: (n: AppNotification) => void
  onDismiss: (n: AppNotification) => void
  /** `compact` no popover do sino; `page` na tela inicial. */
  variant?: 'compact' | 'page'
}

/** Texto da notificação conforme a área e se é um item só ou um grupo. */
export function useNotificationText(area: AttentionArea) {
  const t = useTranslations(`Notifications.${area}`)
  return (n: AppNotification) => {
    const single = n.count === 1 && !!n.subject
    const title = single
      ? t(`${n.kind}.title`, { subject: n.subject ?? '' })
      : t(`${n.kind}.titleMany`, { count: n.count })
    const description =
      single && n.detail
        ? t(`${n.kind}.detail`, { detail: n.detail })
        : t(`${n.kind}.hint`)
    return { title, description }
  }
}

export function NotificationList({
  area,
  notifications,
  isRead,
  onOpen,
  onMarkRead,
  onDismiss,
  variant = 'compact'
}: ListProps) {
  const t = useTranslations('Notifications')
  const text = useNotificationText(area)
  const f = useFormatters()

  if (notifications.length === 0)
    return <NotificationsEmpty variant={variant} />

  return (
    <div
      className={cn(
        'flex flex-col',
        variant === 'page' ? 'mx-auto w-full max-w-4xl gap-5' : 'gap-3'
      )}
    >
      {GROUPS.map((group) => {
        const items = notifications.filter((n) => n.tone === group)
        if (items.length === 0) return null
        return (
          <section key={group} aria-labelledby={`notifications-${group}`}>
            <h3
              id={`notifications-${group}`}
              className="text-muted-foreground mb-1.5 flex items-center gap-2 px-1 text-[11px] font-semibold tracking-wide uppercase"
            >
              <span className={cn('size-1.5 rounded-full', TONE_DOT[group])} />
              {t(`groups.${group}`)}
              <span className="tabular-nums">{items.length}</span>
            </h3>
            <ul
              className={cn(
                'flex flex-col',
                variant === 'page'
                  ? 'bg-card divide-y overflow-hidden rounded-2xl border'
                  : 'gap-1'
              )}
            >
              {items.map((n) => {
                const { title, description } = text(n)
                const read = isRead(n)
                const Icon =
                  PAGE_INDEX[area].find((page) => page.id === n.page)?.icon ??
                  Bell
                return (
                  <li
                    key={n.id}
                    data-read={read || undefined}
                    className={cn(
                      'group/item relative flex items-start gap-3 transition-colors',
                      variant === 'page'
                        ? 'hover:bg-muted/40 p-3 md:p-4'
                        : 'hover:bg-muted/60 rounded-xl p-2.5',
                      read && 'opacity-70'
                    )}
                  >
                    <span
                      className={cn(
                        'relative mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl',
                        ICON_TONE[n.tone]
                      )}
                    >
                      <Icon className="size-4" />
                      {!read && (
                        <span
                          className={cn(
                            'ring-background absolute -top-0.5 -right-0.5 size-2.5 rounded-full ring-2',
                            TONE_DOT[n.tone]
                          )}
                        >
                          <span className="sr-only">{t('new')}</span>
                        </span>
                      )}
                    </span>
                    <div
                      className={cn(
                        'flex min-w-0 flex-1 flex-col gap-2',
                        variant === 'page' &&
                          'md:flex-row md:items-center md:justify-between md:gap-4'
                      )}
                    >
                      <div className="min-w-0">
                        <p
                          className={cn(
                            'text-sm leading-snug',
                            read ? 'font-normal' : 'font-medium'
                          )}
                        >
                          {title}
                        </p>
                        <p className="text-muted-foreground mt-0.5 text-xs leading-snug">
                          {description}
                          {n.date && (
                            <>
                              <span aria-hidden> · </span>
                              <time dateTime={n.date}>
                                {f.relative(n.date)}
                              </time>
                            </>
                          )}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          asChild
                          size="sm"
                          variant={n.tone === 'info' ? 'outline' : 'default'}
                          className="h-10 px-3 md:h-8"
                        >
                          <Link
                            href={n.href as '/home'}
                            onClick={() => onOpen(n)}
                          >
                            {t(`actions.${n.action}`)}
                          </Link>
                        </Button>
                        {!read && (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="text-muted-foreground size-10 md:size-8"
                            aria-label={t('markRead')}
                            title={t('markRead')}
                            onClick={() => onMarkRead(n)}
                          >
                            <Check />
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="text-muted-foreground size-10 md:size-8"
                          aria-label={t('dismiss')}
                          title={t('dismiss')}
                          onClick={() => onDismiss(n)}
                        >
                          <X />
                        </Button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

export function NotificationsEmpty({
  variant = 'compact'
}: {
  variant?: 'compact' | 'page'
}) {
  const t = useTranslations('Notifications')
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        variant === 'page'
          ? 'bg-card rounded-2xl border border-dashed px-6 py-14'
          : 'px-4 py-8'
      )}
    >
      <span className="bg-kpi-accent-soft text-kpi-accent mb-3 flex size-12 items-center justify-center rounded-2xl">
        <PartyPopper className="size-6" />
      </span>
      <p className="text-sm font-semibold">{t('emptyTitle')}</p>
      <p className="text-muted-foreground mt-1 max-w-xs text-xs">
        {t('emptyDescription')}
      </p>
    </div>
  )
}
