'use client'

import { type ReactNode, useMemo } from 'react'
import { useServerPage } from '@/hooks/use-server-page'
import { useResellerOptions } from '@/hooks/use-users'
import { useTransfersPage } from '@/hooks/use-transfers'
import { toTransfersPageParams } from '@/lib/page-params'
import {
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  FilePen,
  Flag,
  ListChecks,
  Trash2
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import type {
  GetAllOwnershipTransferReturn,
  OwnershipTransferStatus
} from '@/lib/api-types'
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
import { transferProductLabel } from '@/components/transfers/product-label'
import { useRegisterCommandRecords } from '@/components/layout/command-menu'

type Transfer = GetAllOwnershipTransferReturn[number]

export type TransferRow = Transfer & { code: string }

type TransfersTableProps = {
  isLoading?: boolean
  emptyState?: ReactNode
  isReseller?: boolean
  onEdit?: (transfer: Transfer) => void
  onEditStatus?: (transfer: Transfer) => void
  /** Atalho para o próximo status (passa pela confirmação de efeito). */
  onChangeStatus?: (transfer: Transfer, status: OwnershipTransferStatus) => void
  onDelete?: (transfer: Transfer) => void
}

const STATUSES: OwnershipTransferStatus[] = [
  'PENDING',
  'APPROVED',
  'FINISHED',
  'CANCELLED'
]

const transferStatusStyles: Record<
  OwnershipTransferStatus,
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
  FINISHED: {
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

/** Próximo passo natural de cada status (pendente → aprovada → finalizada). */
const NEXT_STATUS: Partial<
  Record<OwnershipTransferStatus, OwnershipTransferStatus>
> = {
  PENDING: 'APPROVED',
  APPROVED: 'FINISHED'
}

const INITIAL_PAGE = { page: 1, limit: 50 }

const helper = createDataTableColumnHelper<TransferRow>()

function TransferStatusBadge({ status }: { status: OwnershipTransferStatus }) {
  const t = useTranslations('TransfersTable')
  return (
    <span
      className={cn(
        'rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        transferStatusStyles[status]?.badge
      )}
    >
      {t(`statuses.${status}`)}
    </span>
  )
}

function ResellerCell({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="bg-primary/10 text-primary flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
        {name.slice(0, 1).toUpperCase()}
      </span>
      <span className="truncate font-medium">{name}</span>
    </span>
  )
}

export function TransfersTable({
  isLoading,
  emptyState,
  isReseller,
  onEdit,
  onEditStatus,
  onChangeStatus,
  onDelete
}: TransfersTableProps) {
  const {
    items: transfers,
    server,
    isLoading: isLoadingPage
  } = useServerPage({
    translate: toTransfersPageParams,
    initial: INITIAL_PAGE,
    usePage: useTransfersPage,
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
  const t = useTranslations('TransfersTable')
  const f = useFormatters()

  const rows = useMemo<TransferRow[]>(
    () =>
      transfers.map((transfer) => ({
        ...transfer,
        code: transfer.id.slice(0, 8).toUpperCase()
      })),
    [transfers]
  )

  useRegisterCommandRecords(
    rows.length
      ? {
          label: t('records'),
          icon: ArrowRightLeft,
          records: rows.map((row) => ({
            id: row.id,
            label: `${row.fromResellerName} → ${row.toResellerName}`,
            description: `${transferProductLabel(row, t('pieceRemoved'))} · ${f.date(row.transferDate)}`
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
        helper.accessor('transferDate', {
          header: t('date'),
          size: 150,
          sortFn: 'datetime',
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
        helper.accessor((row) => transferProductLabel(row, t('pieceRemoved')), {
          id: 'product',
          header: t('product'),
          size: 220,
          meta: { label: t('product') },
          cell: ({ row }) => (
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate font-medium">
                {transferProductLabel(row.original, t('pieceRemoved'))}
              </span>
              {row.original.modelName && (
                <span className="text-muted-foreground font-mono text-xs">
                  {row.original.serialNumber}
                </span>
              )}
            </span>
          )
        }),
        helper.accessor((row) => Number(row.salePrice) || 0, {
          id: 'salePrice',
          header: t('price'),
          size: 120,
          meta: {
            label: t('price'),
            format: (v) => f.currency(v)
          },
          cell: ({ row }) => (
            <span className="tabular">
              {row.original.salePrice === null
                ? '—'
                : f.currency(row.original.salePrice)}
            </span>
          )
        }),
        helper.accessor('fromResellerName', {
          header: t('from'),
          size: 200,
          meta: {
            label: t('from'),
            filter: isReseller
              ? undefined
              : { variant: 'select', options: resellerOptions }
          },
          cell: ({ getValue }) => <ResellerCell name={getValue()} />
        }),
        helper.accessor('toResellerName', {
          header: t('to'),
          size: 200,
          meta: {
            label: t('to'),
            filter: isReseller
              ? undefined
              : { variant: 'select', options: resellerOptions }
          },
          cell: ({ getValue }) => <ResellerCell name={getValue()} />
        }),
        helper.accessor('status', {
          header: t('status'),
          size: 130,
          meta: {
            label: t('status'),
            format: (v) => t(`statuses.${v as OwnershipTransferStatus}`),
            export: {
              value: (row: TransferRow) => t(`statuses.${row.status}`)
            },
            filter: {
              variant: 'select',
              options: STATUSES.map((status) => ({
                value: status,
                label: t(`statuses.${status}`),
                dotClassName: transferStatusStyles[status].dot
              }))
            }
          },
          cell: ({ getValue }) => <TransferStatusBadge status={getValue()} />
        })
      ]),
    [t, f, isReseller, resellerOptions]
  )

  const views = useMemo<DataTableView<TransferRow>[]>(
    () => [
      { id: 'all', label: t('views.all') },
      ...STATUSES.map((status) => ({
        id: status.toLowerCase(),
        label: t(`views.${status}`),
        filter: (row: TransferRow) => row.status === status
      }))
    ],
    [t]
  )

  const rowActions = (row: TransferRow): DataTableAction[] => {
    const editable = isEditableStatus(row.status)
    const next = NEXT_STATUS[row.status]
    const actions: DataTableAction[] = []
    if (onChangeStatus && next) {
      actions.push({
        id: 'next-status',
        label: t(`nextAction.${next}`),
        icon: next === 'APPROVED' ? CheckCircle2 : Flag,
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
      storageKey={isReseller ? 'reseller-transfers' : 'admin-transfers'}
      exportFileName={t('exportFileName')}
      isLoading={isLoading || isLoadingPage}
      server={server}
      emptyState={emptyState}
      searchPlaceholder={t('search')}
      initialSorting={[{ id: 'transferDate', desc: true }]}
      initialColumnVisibility={{ code: false }}
      views={views}
      rowActions={rowActions}
      detailLabel={(row) => `${t('overline')} #${row.code}`}
      renderMobileItem={(row) => (
        <div className="flex items-center gap-3">
          <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-full">
            <ArrowRightLeft className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">
              {row.fromResellerName} → {row.toResellerName}
            </div>
            <div className="text-muted-foreground text-xs tabular">
              {f.date(row.transferDate)} ·{' '}
              {transferProductLabel(row, t('pieceRemoved'))}
              {row.salePrice !== null && ` · ${f.currency(row.salePrice)}`}
            </div>
          </div>
          <TransferStatusBadge status={row.status} />
        </div>
      )}
      renderDetail={(row, ctx) => (
        <DetailPanel>
          <DetailHeader
            overline={`${t('overline')} #${row.code}`}
            title={
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{row.fromResellerName}</span>
                <ArrowRight className="text-muted-foreground size-4 shrink-0" />
                <span className="truncate">{row.toResellerName}</span>
              </span>
            }
            subtitle={f.dateTime(row.transferDate)}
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
              { label: t('dateShort'), value: f.dateShort(row.transferDate) },
              { label: t('status'), value: t(`statuses.${row.status}`) },
              { label: t('items'), value: f.number(1) },
              { label: t('since'), value: f.relative(row.transferDate) }
            ]}
          />
          <DetailDivider />
          <DetailBody>
            <DetailSection title={t('product')} aside={<span>{t('qty')}</span>}>
              <DetailList>
                <DetailListItem
                  title={transferProductLabel(row, t('pieceRemoved'))}
                  subtitle={`${row.modelName ? `${row.serialNumber} · ` : ''}${t(
                    'pieceSubtitle',
                    {
                      from: row.fromResellerName,
                      to: row.toResellerName
                    }
                  )}`}
                  quantity={1}
                />
              </DetailList>
            </DetailSection>
          </DetailBody>
          <DetailDivider />
          <DetailFooter>
            <DetailRow label={t('from')} value={row.fromResellerName} />
            <DetailRow label={t('to')} value={row.toResellerName} />
            <DetailTotal label={t('totalItems')} value={f.number(1)} />
            {row.salePrice !== null && (
              <DetailRow label={t('price')} value={f.currency(row.salePrice)} />
            )}
            <DetailStamp
              tone={transferStatusStyles[row.status]?.tone}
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
