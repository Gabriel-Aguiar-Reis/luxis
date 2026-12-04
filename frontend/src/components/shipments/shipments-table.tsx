'use client'

import { type ReactNode, useMemo } from 'react'
import { useServerPage } from '@/hooks/use-server-page'
import { useResellerOptions } from '@/hooks/use-users'
import { useShipmentsPage } from '@/hooks/use-shipments'
import { toShipmentsPageParams } from '@/lib/page-params'
import {
  CheckCircle2,
  FilePen,
  ListChecks,
  PackageCheck,
  Trash2,
  Truck
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import type {
  GetAllShipmentsResponse,
  GetOneShipmentResponse,
  ShipmentStatus
} from '@/hooks/use-shipments'
import { isEditableStatus } from '@/lib/permissions'
import { useFormatters } from '@/lib/use-formatters'
import { cn } from '@/lib/utils'
import {
  type DataTableAction,
  type DataTableView,
  DataTable
} from '@/components/data-table/data-table'
import { createDataTableColumnHelper } from '@/components/data-table/features'
import {
  DetailActions,
  DetailBody,
  DetailDivider,
  DetailFooter,
  DetailHeader,
  DetailList,
  DetailListItem,
  DetailPanel,
  DetailRow,
  DetailSection,
  DetailStamp,
  DetailStats,
  DetailTotal,
  IconAction
} from '@/components/data-table/detail-panel'
import { useRegisterCommandRecords } from '@/components/layout/command-menu'

export type ShipmentRow = GetOneShipmentResponse & {
  code: string
  itemCount: number
  totalValue: number
  models: string
  serials: string
}

type ShipmentsTableProps = {
  isLoading?: boolean
  emptyState?: ReactNode
  /** Área da revendedora: esconde a coluna de revendedora e usa outra chave. */
  isReseller?: boolean
  onEdit?: (shipment: GetOneShipmentResponse) => void
  onEditStatus?: (shipment: GetOneShipmentResponse) => void
  /** Atalho para o próximo status (passa pela confirmação de efeito). */
  onChangeStatus?: (
    shipment: GetOneShipmentResponse,
    status: ShipmentStatus
  ) => void
  onDelete?: (shipment: GetOneShipmentResponse) => void
}

const STATUSES: ShipmentStatus[] = [
  'PENDING',
  'APPROVED',
  'DELIVERED',
  'CANCELLED'
]

const shipmentStatusStyles: Record<
  ShipmentStatus,
  {
    badge: string
    dot: string
    tone: 'warning' | 'info' | 'success' | 'danger'
  }
> = {
  PENDING: {
    badge: 'bg-badge-5 text-badge-text-5',
    dot: 'bg-badge-text-5',
    tone: 'warning'
  },
  APPROVED: {
    badge: 'bg-badge-3 text-badge-text-3',
    dot: 'bg-badge-text-3',
    tone: 'info'
  },
  DELIVERED: {
    badge: 'bg-badge-4 text-badge-text-4',
    dot: 'bg-badge-text-4',
    tone: 'success'
  },
  CANCELLED: {
    badge: 'bg-badge-6 text-badge-text-6',
    dot: 'bg-badge-text-6',
    tone: 'danger'
  }
}

/** Próximo passo natural de cada status (pendente → aprovado → entregue). */
const NEXT_STATUS: Partial<Record<ShipmentStatus, ShipmentStatus>> = {
  PENDING: 'APPROVED',
  APPROVED: 'DELIVERED'
}

const INITIAL_PAGE = { page: 1, limit: 50 }

const helper = createDataTableColumnHelper<ShipmentRow>()

function ShipmentStatusBadge({ status }: { status: ShipmentStatus }) {
  const t = useTranslations('ShipmentsTable')
  return (
    <span
      className={cn(
        'rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        shipmentStatusStyles[status]?.badge
      )}
    >
      {t(`statuses.${status}`)}
    </span>
  )
}

export function ShipmentsTable({
  isLoading,
  emptyState,
  isReseller,
  onEdit,
  onEditStatus,
  onChangeStatus,
  onDelete
}: ShipmentsTableProps) {
  const {
    items: shipments,
    server,
    isLoading: isLoadingPage
  } = useServerPage({
    translate: toShipmentsPageParams,
    initial: INITIAL_PAGE,
    usePage: useShipmentsPage,
    statuses: STATUSES
  })
  const resellers = useResellerOptions(!isReseller)
  const resellerOptions = useMemo(
    () =>
      resellers
        .map((r) => ({ label: r.name, value: r.id }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [resellers]
  )
  const t = useTranslations('ShipmentsTable')
  const f = useFormatters()

  const rows = useMemo<ShipmentRow[]>(
    () =>
      shipments.map((shipment) => ({
        ...shipment,
        code: shipment.id.slice(0, 8).toUpperCase(),
        itemCount: shipment.products.length,
        totalValue: shipment.products.reduce(
          (acc, product) => acc + Number(product.salePrice.value),
          0
        ),
        models: [
          ...new Set(shipment.products.map((p) => p.modelName.value))
        ].join(', '),
        serials: shipment.products.map((p) => p.serialNumber.value).join(' ')
      })),
    [shipments]
  )

  useRegisterCommandRecords(
    rows.length
      ? {
          label: t('records'),
          icon: Truck,
          records: rows.map((row) => ({
            id: row.id,
            label: `${t('overline')} #${row.code} · ${row.resellerName}`,
            description: `${f.date(row.createdAt)} · ${t('itemCount', { count: row.itemCount })}`
          }))
        }
      : null
  )

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor('code', {
          enableSorting: false,
          header: t('code'),
          size: 120,
          meta: { label: t('code') },
          cell: ({ getValue }) => (
            <span className="text-muted-foreground font-mono text-xs">
              #{getValue()}
            </span>
          )
        }),
        helper.accessor('createdAt', {
          header: t('shipmentDate'),
          size: 150,
          sortFn: 'datetime',
          meta: {
            label: t('shipmentDate'),
            export: { format: 'date' },
            filter: { variant: 'date' },
            format: (v) => f.date(v as string)
          },
          cell: ({ getValue }) => (
            <span className="tabular">{f.date(getValue())}</span>
          )
        }),
        helper.accessor('resellerName', {
          header: t('reseller'),
          size: 220,
          meta: {
            label: t('reseller'),
            filter: isReseller
              ? undefined
              : { variant: 'select', options: resellerOptions }
          },
          cell: ({ getValue }) => (
            <span className="flex items-center gap-2.5">
              <span className="bg-primary/10 text-primary flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                {getValue().slice(0, 1).toUpperCase()}
              </span>
              <span className="truncate font-medium">{getValue()}</span>
            </span>
          )
        }),
        helper.accessor('status', {
          header: t('status'),
          size: 130,
          meta: {
            label: t('status'),
            format: (v) => t(`statuses.${v as ShipmentStatus}`),
            export: {
              value: (row: ShipmentRow) => t(`statuses.${row.status}`)
            },
            filter: {
              variant: 'select',
              options: STATUSES.map((status) => ({
                value: status,
                label: t(`statuses.${status}`),
                dotClassName: shipmentStatusStyles[status].dot
              }))
            }
          },
          cell: ({ getValue }) => <ShipmentStatusBadge status={getValue()} />
        }),
        helper.accessor('models', {
          enableSorting: false,
          header: t('models'),
          size: 240,
          meta: { label: t('models') },
          cell: ({ getValue }) => (
            <span className="text-muted-foreground truncate">{getValue()}</span>
          )
        }),
        helper.accessor('serials', {
          enableSorting: false,
          header: t('serials'),
          size: 240,
          meta: { label: t('serials') },
          cell: ({ getValue }) => (
            <span className="text-muted-foreground truncate font-mono text-xs">
              {getValue()}
            </span>
          )
        }),
        helper.accessor('itemCount', {
          header: t('items'),
          size: 100,
          meta: {
            label: t('items'),
            align: 'end',
            export: { format: 'integer' },
            format: (v) => f.number(v)
          },
          cell: ({ getValue }) => (
            <span className="tabular">{f.number(getValue())}</span>
          )
        }),
        helper.accessor('totalValue', {
          enableSorting: false,
          header: t('value'),
          size: 150,
          meta: {
            label: t('value'),
            align: 'end',
            export: { format: 'currency' },
            format: f.currency
          },
          cell: ({ getValue }) => (
            <span className="font-medium tabular">
              {f.currency(getValue())}
            </span>
          )
        })
      ]),
    [t, f, isReseller, resellerOptions]
  )

  const views = useMemo<DataTableView<ShipmentRow>[]>(
    () => [
      { id: 'all', label: t('views.all') },
      ...STATUSES.map((status) => ({
        id: status.toLowerCase(),
        label: t(`views.${status}`),
        filter: (row: ShipmentRow) => row.status === status
      }))
    ],
    [t]
  )

  const rowActions = (row: ShipmentRow): DataTableAction[] => {
    const editable = isEditableStatus(row.status)
    const next = NEXT_STATUS[row.status]
    const actions: DataTableAction[] = []
    if (onChangeStatus && next) {
      actions.push({
        id: 'next-status',
        label: t(`nextAction.${next}`),
        icon: next === 'APPROVED' ? CheckCircle2 : PackageCheck,
        primary: true,
        onSelect: () => onChangeStatus(row, next)
      })
    }
    if (onEdit) {
      actions.push({
        id: 'edit',
        label: t('info'),
        icon: FilePen,
        disabled: !editable,
        onSelect: () => onEdit(row)
      })
    }
    if (onEditStatus) {
      actions.push({
        id: 'status',
        label: t('statusAction'),
        icon: ListChecks,
        onSelect: () => onEditStatus(row)
      })
    }
    if (onDelete) {
      actions.push({
        id: 'delete',
        label: t('delete'),
        icon: Trash2,
        destructive: true,
        separator: true,
        disabled: !editable,
        onSelect: () => onDelete(row)
      })
    }
    return actions
  }

  return (
    <DataTable
      data={rows}
      columns={columns}
      getRowId={(row) => row.id}
      storageKey={isReseller ? 'reseller-shipments' : 'admin-shipments'}
      exportFileName={t('exportFileName')}
      isLoading={isLoading || isLoadingPage}
      server={server}
      emptyState={emptyState}
      searchPlaceholder={t('search')}
      initialSorting={[{ id: 'createdAt', desc: true }]}
      initialColumnVisibility={{
        code: false,
        serials: false,
        resellerName: !isReseller
      }}
      views={views}
      rowActions={rowActions}
      detailLabel={(row) => `${t('overline')} #${row.code}`}
      renderMobileItem={(row) => (
        <div className="flex items-center gap-3">
          <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
            {row.resellerName.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{row.resellerName}</div>
            <div className="text-muted-foreground text-xs tabular">
              {f.date(row.createdAt)} ·{' '}
              {t('itemCount', { count: row.itemCount })}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <div className="text-sm font-semibold tabular">
              {f.currency(row.totalValue)}
            </div>
            <ShipmentStatusBadge status={row.status} />
          </div>
        </div>
      )}
      renderDetail={(row, ctx) => (
        <DetailPanel>
          <DetailHeader
            overline={`${t('overline')} #${row.code}`}
            title={row.resellerName}
            subtitle={f.dateTime(row.createdAt)}
            onClose={ctx.close}
            onNext={ctx.next}
            onPrevious={ctx.previous}
            actions={
              onEdit &&
              isEditableStatus(row.status) && (
                <IconAction label={t('info')} onClick={() => onEdit(row)}>
                  <FilePen />
                </IconAction>
              )
            }
          />
          <DetailStats
            items={[
              { label: t('date'), value: f.dateShort(row.createdAt) },
              { label: t('status'), value: t(`statuses.${row.status}`) },
              { label: t('items'), value: f.number(row.itemCount) },
              { label: t('value'), value: f.currencyCompact(row.totalValue) }
            ]}
          />
          <DetailDivider />
          <DetailBody>
            <DetailSection
              title={t('products')}
              aside={
                <>
                  <span>{t('qty')}</span>
                  <span>{t('price')}</span>
                </>
              }
            >
              {row.products.length === 0 ? (
                <p className="text-muted-foreground py-6 text-center text-sm">
                  {t('noItems')}
                </p>
              ) : (
                <DetailList>
                  {row.products.map((product) => (
                    <DetailListItem
                      key={product.id}
                      title={product.modelName.value}
                      subtitle={
                        <span className="font-mono">
                          {product.serialNumber.value}
                        </span>
                      }
                      quantity={1}
                      value={f.currency(product.salePrice.value)}
                    />
                  ))}
                </DetailList>
              )}
            </DetailSection>
          </DetailBody>
          <DetailDivider />
          <DetailFooter>
            <DetailRow
              label={t('items')}
              value={t('itemCount', { count: row.itemCount })}
            />
            <DetailTotal
              label={t('total')}
              currency="R$"
              value={f.amount(row.totalValue)}
            />
            <DetailStamp
              tone={shipmentStatusStyles[row.status]?.tone}
              label={t(`statuses.${row.status}`)}
              description={t(`stampDescriptions.${row.status}`)}
            />
            <DetailActions actions={rowActions(row)} />
          </DetailFooter>
        </DetailPanel>
      )}
    />
  )
}
