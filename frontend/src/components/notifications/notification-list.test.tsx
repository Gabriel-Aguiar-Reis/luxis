import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AppNotification } from '@/components/dashboard/attention'
import { NotificationList } from '@/components/notifications/notification-list'

vi.mock('next-intl', () => ({
  useLocale: () => 'pt',
  useTranslations:
    (namespace: string) => (key: string, values?: Record<string, unknown>) =>
      `${namespace}.${key}${values ? JSON.stringify(values) : ''}`
}))

vi.mock('@/lib/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    onClick
  }: {
    href: string
    children: React.ReactNode
    onClick?: () => void
  }) => (
    <a
      href={href}
      onClick={(event) => {
        event.preventDefault()
        onClick?.()
      }}
    >
      {children}
    </a>
  )
}))

const overdue: AppNotification = {
  id: 'saleOverdue:a',
  version: 'INSTALLMENTS_OVERDUE',
  kind: 'saleOverdue',
  tone: 'urgent',
  page: 'sales',
  count: 1,
  subject: 'Ana',
  detail: 'Marina',
  href: '/home/sales?id=a',
  action: 'open'
}
const shipments: AppNotification = {
  id: 'shipmentPending:group',
  version: '4:x',
  kind: 'shipmentPending',
  tone: 'action',
  page: 'shipments',
  count: 4,
  href: '/home/shipments',
  action: 'approve'
}

function setup(read = new Set<string>()) {
  const handlers = {
    onOpen: vi.fn(),
    onMarkRead: vi.fn(),
    onDismiss: vi.fn()
  }
  render(
    <NotificationList
      area="admin"
      notifications={[overdue, shipments]}
      isRead={(n) => read.has(n.id)}
      {...handlers}
    />
  )
  return handlers
}

describe('NotificationList', () => {
  it('agrupa por urgência e usa o texto de item único ou de grupo', () => {
    setup()
    const urgent = screen.getByRole('region', {
      name: /Notifications\.groups\.urgent/
    })
    expect(
      within(urgent).getByText(
        'Notifications.admin.saleOverdue.title{"subject":"Ana"}'
      )
    ).toBeInTheDocument()
    expect(
      within(urgent).getByText(
        'Notifications.admin.saleOverdue.detail{"detail":"Marina"}'
      )
    ).toBeInTheDocument()
    const action = screen.getByRole('region', {
      name: /Notifications\.groups\.action/
    })
    expect(
      within(action).getByText(
        'Notifications.admin.shipmentPending.titleMany{"count":4}'
      )
    ).toBeInTheDocument()
  })

  it('leva à tela certa e avisa ao abrir, marcar e dispensar', () => {
    const handlers = setup()
    const link = screen.getByRole('link', {
      name: 'Notifications.actions.approve'
    })
    expect(link).toHaveAttribute('href', '/home/shipments')
    fireEvent.click(link)
    expect(handlers.onOpen).toHaveBeenCalledWith(shipments)

    fireEvent.click(
      screen.getAllByRole('button', { name: 'Notifications.markRead' })[0]
    )
    expect(handlers.onMarkRead).toHaveBeenCalledWith(overdue)

    fireEvent.click(
      screen.getAllByRole('button', { name: 'Notifications.dismiss' })[1]
    )
    expect(handlers.onDismiss).toHaveBeenCalledWith(shipments)
  })

  it('lida não oferece "marcar como lida" nem o selo de nova', () => {
    setup(new Set([overdue.id, shipments.id]))
    expect(
      screen.queryByRole('button', { name: 'Notifications.markRead' })
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Notifications.new')).not.toBeInTheDocument()
  })

  it('mostra o estado vazio', () => {
    render(
      <NotificationList
        area="reseller"
        notifications={[]}
        isRead={() => false}
        onOpen={vi.fn()}
        onMarkRead={vi.fn()}
        onDismiss={vi.fn()}
      />
    )
    expect(screen.getByText('Notifications.emptyTitle')).toBeInTheDocument()
  })
})
