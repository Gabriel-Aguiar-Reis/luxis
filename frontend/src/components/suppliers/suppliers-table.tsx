'use client'

import { useMemo } from 'react'
import { PackagePlus, Pencil, Phone, Store, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { Supplier } from '@/lib/api-types'
import type { GetAllBatchesResponse } from '@/hooks/use-batches'
import { formatBrPhone } from '@/lib/format-phone'
import { useFormatters } from '@/lib/use-formatters'
import { useRouter } from '@/lib/i18n/navigation'
import {
  type DataTableAction,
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
  DetailSection,
  DetailStats,
  DetailTotal,
  IconAction
} from '@/components/data-table/detail-panel'
import { useRegisterCommandRecords } from '@/components/layout/command-menu'

export type SupplierRow = Supplier & {
  phoneLabel: string
  batchCount: number
  itemCount: number
  totalCost: number
  lastArrival: string | null
  batches: GetAllBatchesResponse
}

type SuppliersTableProps = {
  suppliers: Supplier[]
  batches: GetAllBatchesResponse
  isLoading?: boolean
  emptyState?: React.ReactNode
  onEdit?: (supplier: Supplier) => void
  onDelete?: (supplier: Supplier) => void
}

const helper = createDataTableColumnHelper<SupplierRow>()

export function SuppliersTable({
  suppliers,
  batches,
  isLoading,
  emptyState,
  onEdit,
  onDelete
}: SuppliersTableProps) {
  const t = useTranslations('SuppliersTable')
  const f = useFormatters()
  const router = useRouter()

  const rows = useMemo<SupplierRow[]>(
    () =>
      suppliers.map((supplier) => {
        const own = batches
          .filter((batch) => batch.supplierId === supplier.id)
          .sort((a, b) => b.arrivalDate.localeCompare(a.arrivalDate))
        return {
          ...supplier,
          phoneLabel: formatBrPhone(supplier.phone.value),
          batchCount: own.length,
          itemCount: own.reduce((acc, batch) => acc + batch.totalItems, 0),
          totalCost: own.reduce(
            (acc, batch) => acc + Number(batch.totalCost.value),
            0
          ),
          lastArrival: own[0]?.arrivalDate ?? null,
          batches: own
        }
      }),
    [suppliers, batches]
  )

  useRegisterCommandRecords(
    rows.length
      ? {
          label: t('records'),
          icon: Store,
          records: rows.map((row) => ({
            id: row.id,
            label: row.name.value,
            description: row.phoneLabel
          }))
        }
      : null
  )

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor((row) => row.name.value, {
          id: 'name',
          header: t('name'),
          size: 260,
          meta: { label: t('name') },
          cell: ({ row }) => (
            <span className="flex items-center gap-2.5">
              <span className="bg-primary/10 text-primary flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                {row.original.name.value.slice(0, 1).toUpperCase()}
              </span>
              <span className="truncate font-medium">
                {row.original.name.value}
              </span>
            </span>
          )
        }),
        helper.accessor('phoneLabel', {
          header: t('phone'),
          size: 170,
          meta: { label: t('phone') },
          cell: ({ getValue }) => (
            <span className="text-muted-foreground tabular">{getValue()}</span>
          )
        }),
        helper.accessor('batchCount', {
          header: t('batches'),
          size: 110,
          meta: {
            label: t('batches'),
            align: 'end',
            export: { format: 'integer' },
            filter: { variant: 'range' },
            footerSum: true,
            format: (v) => f.number(v)
          }
        }),
        helper.accessor('itemCount', {
          header: t('items'),
          size: 110,
          meta: {
            label: t('items'),
            align: 'end',
            export: { format: 'integer' },
            footerSum: true,
            format: (v) => f.number(v)
          }
        }),
        helper.accessor('totalCost', {
          header: t('totalCost'),
          size: 160,
          meta: {
            label: t('totalCost'),
            align: 'end',
            export: { format: 'currency' },
            filter: { variant: 'range', format: f.currencyCompact },
            footerSum: true,
            format: f.currency
          },
          cell: ({ getValue }) => (
            <span className="font-medium">{f.currency(getValue())}</span>
          )
        }),
        helper.accessor('lastArrival', {
          header: t('lastArrival'),
          size: 150,
          sortFn: 'datetime',
          sortUndefined: 'last',
          meta: {
            label: t('lastArrival'),
            export: { format: 'date' },
            filter: { variant: 'date' },
            format: (v) => f.date(v as string)
          },
          cell: ({ getValue }) => (
            <span className="text-muted-foreground">{f.date(getValue())}</span>
          )
        })
      ]),
    [t, f]
  )

  const rowActions = (row: SupplierRow): DataTableAction[] => [
    {
      id: 'batch',
      label: t('registerBatch'),
      icon: PackagePlus,
      primary: true,
      onSelect: () => router.push('/home/batches/create')
    },
    {
      id: 'call',
      label: t('call'),
      icon: Phone,
      onSelect: () => window.open(`tel:${row.phone.value}`)
    },
    ...(onEdit
      ? [
          {
            id: 'edit',
            label: t('edit'),
            icon: Pencil,
            onSelect: () => onEdit(row)
          }
        ]
      : []),
    ...(onDelete
      ? [
          {
            id: 'delete',
            label: t('delete'),
            icon: Trash2,
            destructive: true,
            separator: true,
            disabled: row.batchCount > 0,
            onSelect: () => onDelete(row)
          }
        ]
      : [])
  ]

  return (
    <DataTable
      data={rows}
      columns={columns}
      getRowId={(row) => row.id}
      storageKey="admin-suppliers"
      exportFileName={t('exportFileName')}
      isLoading={isLoading}
      emptyState={emptyState}
      searchPlaceholder={t('search')}
      initialSorting={[{ id: 'name', desc: false }]}
      rowActions={rowActions}
      detailLabel={(row) => row.name.value}
      renderMobileItem={(row) => (
        <div className="flex items-center gap-3">
          <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
            {row.name.value.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{row.name.value}</div>
            <div className="text-muted-foreground text-xs tabular">
              {row.phoneLabel}
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm font-semibold tabular">
              {f.currency(row.totalCost)}
            </div>
            <div className="text-muted-foreground text-xs">
              {t('batchCount', { count: row.batchCount })}
            </div>
          </div>
        </div>
      )}
      renderDetail={(row, ctx) => (
        <DetailPanel>
          <DetailHeader
            overline={t('overline')}
            title={row.name.value}
            subtitle={row.phoneLabel}
            onClose={ctx.close}
            onNext={ctx.next}
            onPrevious={ctx.previous}
            actions={
              onEdit && (
                <IconAction label={t('edit')} onClick={() => onEdit(row)}>
                  <Pencil />
                </IconAction>
              )
            }
          />
          <DetailStats
            items={[
              { label: t('batches'), value: f.number(row.batchCount) },
              { label: t('items'), value: f.number(row.itemCount) },
              { label: t('lastArrival'), value: f.dateShort(row.lastArrival) },
              { label: t('since'), value: f.relative(row.lastArrival) }
            ]}
          />
          <DetailDivider />
          <DetailBody>
            <DetailSection
              title={t('recentBatches')}
              aside={
                <>
                  <span>{t('items')}</span>
                  <span>{t('cost')}</span>
                </>
              }
            >
              {row.batches.length === 0 ? (
                <p className="text-muted-foreground py-6 text-center text-sm">
                  {t('noBatches')}
                </p>
              ) : (
                <DetailList>
                  {row.batches.map((batch) => (
                    <DetailListItem
                      key={batch.id}
                      title={f.date(batch.arrivalDate)}
                      subtitle={t('modelsInBatch', {
                        count: new Set(batch.items.map((i) => i.modelId)).size
                      })}
                      quantity={batch.totalItems}
                      value={f.currency(batch.totalCost.value)}
                    />
                  ))}
                </DetailList>
              )}
            </DetailSection>
          </DetailBody>
          <DetailDivider />
          <DetailFooter>
            <DetailTotal
              label={t('totalInvested')}
              currency="R$"
              value={f.amount(row.totalCost)}
            />
            <DetailActions actions={rowActions(row)} />
          </DetailFooter>
        </DetailPanel>
      )}
    />
  )
}
