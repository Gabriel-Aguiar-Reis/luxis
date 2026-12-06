'use client'

import { useCallback, useMemo } from 'react'
import { CheckCheck, Inbox, PhoneCall, XCircle } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import type { AdminOrderDto } from '@/api/model'
import {
  type DataTableAction,
  DataTable
} from '@/components/data-table/data-table'
import {
  DetailActions,
  DetailBody,
  DetailDivider,
  DetailField,
  DetailFooter,
  DetailHeader,
  DetailPanel,
  DetailSection
} from '@/components/data-table/detail-panel'
import { createDataTableColumnHelper } from '@/components/data-table/features'
import { OrderStatusChip } from '@/components/orders/order-status-chip'
import { useOrdersPage, useUpdateOrderStatus } from '@/hooks/use-orders'
import { useServerPage } from '@/hooks/use-server-page'
import { useResellerFilter } from '@/hooks/use-users'
import {
  formatDistanceKm,
  ORDER_STATUSES,
  type OrderAction,
  orderStatusClass,
  toOrdersPageParams,
  validNextStatuses
} from '@/lib/orders'
import { useFormatters } from '@/lib/use-formatters'

export type AdminOrderRow = AdminOrderDto & {
  /** Cliente, para busca/exportação. */
  customerName: string
}

const INITIAL_PAGE = { page: 1, limit: 50 }
const helper = createDataTableColumnHelper<AdminOrderRow>()

const ACTION_ICON: Record<OrderAction, typeof PhoneCall> = {
  CONTACTED: PhoneCall,
  CONFIRMED: CheckCheck,
  LOST: XCircle
}

/** Tabela de orders (admin): filtros de status, revendedora e período; painel de detalhe. */
export function AdminOrdersTable() {
  const t = useTranslations('AdminOrders')
  const tStatuses = useTranslations('Orders.statuses')
  const tActions = useTranslations('MyOrders.actions')
  const f = useFormatters()
  const locale = useLocale()
  const queryClient = useQueryClient()
  const update = useUpdateOrderStatus(queryClient)
  const { options: resellerOptions, onSearch: onResellerSearch } =
    useResellerFilter()

  const {
    items: orders,
    server,
    isLoading
  } = useServerPage({
    translate: toOrdersPageParams,
    initial: INITIAL_PAGE,
    usePage: useOrdersPage
  })

  const rows = useMemo<AdminOrderRow[]>(
    () =>
      orders.map((order) => ({ ...order, customerName: order.customer.name })),
    [orders]
  )

  const resellerLabel = useCallback(
    (row: AdminOrderRow) => row.resellerName ?? t('administration'),
    [t]
  )

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor('code', {
          enableSorting: false,
          header: t('code'),
          size: 110,
          meta: { label: t('code') },
          cell: ({ getValue }) => (
            <span className="text-muted-foreground font-mono text-xs">
              #{getValue()}
            </span>
          )
        }),
        helper.accessor('createdAt', {
          enableSorting: false,
          header: t('date'),
          size: 150,
          meta: {
            label: t('date'),
            export: { format: 'date' },
            filter: { variant: 'date' },
            format: (v) => f.date(v as string)
          },
          cell: ({ getValue }) => (
            <span className="tabular">{f.date(getValue())}</span>
          )
        }),
        helper.accessor('productName', {
          enableSorting: false,
          header: t('piece'),
          size: 220,
          meta: { label: t('piece') },
          cell: ({ getValue }) => (
            <span className="truncate font-medium">{getValue()}</span>
          )
        }),
        helper.accessor('customerName', {
          enableSorting: false,
          header: t('customer'),
          size: 230,
          meta: {
            label: t('customer'),
            export: {
              value: (row: AdminOrderRow) =>
                `${row.customer.name} ${row.customer.cpfMask ?? ''}`.trim()
            }
          },
          cell: ({ row }) => (
            <span className="flex min-w-0 flex-col ordering-tight">
              <span className="truncate font-medium">
                {row.original.customer.name}
              </span>
              {row.original.customer.cpfMask && (
                <span className="text-muted-foreground text-xs tabular">
                  {row.original.customer.cpfMask}
                </span>
              )}
            </span>
          )
        }),
        helper.accessor('resellerName', {
          enableSorting: false,
          header: t('reseller'),
          size: 200,
          meta: {
            label: t('reseller'),
            filter: {
              variant: 'select',
              options: resellerOptions,
              onSearch: onResellerSearch
            },
            export: { value: resellerLabel }
          },
          cell: ({ row }) => (
            <span className="truncate">{resellerLabel(row.original)}</span>
          )
        }),
        helper.accessor('assignedBy', {
          enableSorting: false,
          header: t('assignment'),
          size: 230,
          meta: {
            label: t('assignment'),
            format: (v) => t(`assignedBy.${v as AdminOrderRow['assignedBy']}`)
          },
          cell: ({ getValue }) => (
            <span className="text-muted-foreground truncate">
              {t(`assignedBy.${getValue()}`)}
            </span>
          )
        }),
        helper.accessor('distanceKm', {
          enableSorting: false,
          header: t('distance'),
          size: 110,
          meta: {
            label: t('distance'),
            export: {
              value: (row: AdminOrderRow) =>
                formatDistanceKm(row.distanceKm, locale)
            }
          },
          cell: ({ row }) => (
            <span className="text-muted-foreground tabular">
              {formatDistanceKm(row.original.distanceKm, locale)}
            </span>
          )
        }),
        // Única coluna ordenável: o backend ordena por status (NEW primeiro).
        helper.accessor('status', {
          header: t('status'),
          size: 130,
          meta: {
            label: t('status'),
            format: (v) => tStatuses(v as AdminOrderRow['status']),
            export: { value: (row: AdminOrderRow) => tStatuses(row.status) },
            filter: {
              variant: 'select',
              options: ORDER_STATUSES.map((status) => ({
                value: status,
                label: tStatuses(status),
                dotClassName: orderStatusClass[status].split(' ')[0]
              }))
            }
          },
          cell: ({ getValue }) => <OrderStatusChip status={getValue()} />
        })
      ]),
    [t, tStatuses, f, locale, resellerOptions, onResellerSearch, resellerLabel]
  )

  const rowActions = (row: AdminOrderRow): DataTableAction[] =>
    validNextStatuses(row.status).map((status) => ({
      id: status,
      label: tActions(status),
      icon: ACTION_ICON[status],
      primary: status === 'CONTACTED' || status === 'CONFIRMED',
      destructive: status === 'LOST',
      // Só há carteira para order de revendedora.
      onSelect: () =>
        update.mutate(row.id, status, { portfolio: row.resellerId !== null })
    }))

  return (
    <DataTable
      data={rows}
      columns={columns}
      getRowId={(row) => row.id}
      storageKey="admin-orders"
      exportFileName={t('exportFileName')}
      isLoading={isLoading}
      server={server}
      searchPlaceholder={t('search')}
      initialColumnVisibility={{ code: false }}
      rowActions={rowActions}
      detailLabel={(row) => `${t('overline')} #${row.code}`}
      emptyState={
        <div className="text-muted-foreground flex flex-col items-center gap-2 p-8 text-center text-sm">
          <Inbox className="size-6" />
          {t('empty')}
        </div>
      }
      renderMobileItem={(row) => (
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{row.productName}</div>
            <div className="truncate text-sm">
              {row.customer.name}
              {row.customer.cpfMask && (
                <span className="text-muted-foreground tabular">
                  {' '}
                  · {row.customer.cpfMask}
                </span>
              )}
            </div>
            <div className="text-muted-foreground truncate text-xs">
              {resellerLabel(row)} · {f.date(row.createdAt)}
            </div>
          </div>
          <OrderStatusChip status={row.status} />
        </div>
      )}
      renderDetail={(row, ctx) => (
        <DetailPanel>
          <DetailHeader
            overline={`${t('overline')} #${row.code}`}
            title={row.productName}
            subtitle={f.dateTime(row.createdAt)}
            onClose={ctx.close}
            onNext={ctx.next}
            onPrevious={ctx.previous}
          />
          <DetailDivider />
          <DetailBody>
            <DetailSection title={t('customer')}>
              <DetailField label={t('name')} value={row.customer.name} />
              <DetailField
                label={t('cpf')}
                value={row.customer.cpfMask ?? '—'}
              />
              <DetailField
                label={t('email')}
                value={row.customer.email ?? '—'}
              />
            </DetailSection>
            <DetailSection title={t('request')}>
              <DetailField
                label={t('status')}
                value={<OrderStatusChip status={row.status} />}
              />
              <DetailField label={t('reseller')} value={resellerLabel(row)} />
              <DetailField
                label={t('assignment')}
                value={t(`assignedBy.${row.assignedBy}`)}
              />
              <DetailField
                label={t('distance')}
                value={formatDistanceKm(row.distanceKm, locale)}
              />
              <DetailField
                label={t('contactedAt')}
                value={row.contactedAt ? f.dateTime(row.contactedAt) : '—'}
              />
              <DetailField
                label={t('waOpenedAt')}
                value={row.waOpenedAt ? f.dateTime(row.waOpenedAt) : '—'}
              />
            </DetailSection>
          </DetailBody>
          <DetailDivider />
          <DetailFooter>
            <DetailActions actions={rowActions(row)} />
          </DetailFooter>
        </DetailPanel>
      )}
    />
  )
}
