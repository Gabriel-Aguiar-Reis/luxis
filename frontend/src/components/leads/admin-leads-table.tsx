'use client'

import { useCallback, useMemo } from 'react'
import { CheckCheck, Inbox, PhoneCall, XCircle } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import type { AdminLeadDto } from '@/api/model'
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
import { LeadStatusChip } from '@/components/leads/lead-status-chip'
import { useLeadsPage, useUpdateLeadStatus } from '@/hooks/use-leads'
import { useServerPage } from '@/hooks/use-server-page'
import { useResellerFilter } from '@/hooks/use-users'
import {
  formatDistanceKm,
  LEAD_STATUSES,
  type LeadAction,
  leadStatusClass,
  toLeadsPageParams,
  validNextStatuses
} from '@/lib/leads'
import { useFormatters } from '@/lib/use-formatters'

export type AdminLeadRow = AdminLeadDto & {
  /** Cliente, para busca/exportação. */
  customerName: string
}

const INITIAL_PAGE = { page: 1, limit: 50 }
const helper = createDataTableColumnHelper<AdminLeadRow>()

const ACTION_ICON: Record<LeadAction, typeof PhoneCall> = {
  CONTACTED: PhoneCall,
  SOLD: CheckCheck,
  LOST: XCircle
}

/** Tabela de leads (admin): filtros de status, revendedora e período; painel de detalhe. */
export function AdminLeadsTable() {
  const t = useTranslations('AdminLeads')
  const tStatuses = useTranslations('Leads.statuses')
  const tActions = useTranslations('MyLeads.actions')
  const f = useFormatters()
  const locale = useLocale()
  const queryClient = useQueryClient()
  const update = useUpdateLeadStatus(queryClient)
  const { options: resellerOptions, onSearch: onResellerSearch } =
    useResellerFilter()

  const {
    items: leads,
    server,
    isLoading
  } = useServerPage({
    translate: toLeadsPageParams,
    initial: INITIAL_PAGE,
    usePage: useLeadsPage
  })

  const rows = useMemo<AdminLeadRow[]>(
    () => leads.map((lead) => ({ ...lead, customerName: lead.customer.name })),
    [leads]
  )

  const resellerLabel = useCallback(
    (row: AdminLeadRow) => row.resellerName ?? t('administration'),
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
              value: (row: AdminLeadRow) =>
                `${row.customer.name} ${row.customer.cpfMask ?? ''}`.trim()
            }
          },
          cell: ({ row }) => (
            <span className="flex min-w-0 flex-col leading-tight">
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
            format: (v) => t(`assignedBy.${v as AdminLeadRow['assignedBy']}`)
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
              value: (row: AdminLeadRow) =>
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
            format: (v) => tStatuses(v as AdminLeadRow['status']),
            export: { value: (row: AdminLeadRow) => tStatuses(row.status) },
            filter: {
              variant: 'select',
              options: LEAD_STATUSES.map((status) => ({
                value: status,
                label: tStatuses(status),
                dotClassName: leadStatusClass[status].split(' ')[0]
              }))
            }
          },
          cell: ({ getValue }) => <LeadStatusChip status={getValue()} />
        })
      ]),
    [t, tStatuses, f, locale, resellerOptions, onResellerSearch, resellerLabel]
  )

  const rowActions = (row: AdminLeadRow): DataTableAction[] =>
    validNextStatuses(row.status).map((status) => ({
      id: status,
      label: tActions(status),
      icon: ACTION_ICON[status],
      primary: status === 'CONTACTED' || status === 'SOLD',
      destructive: status === 'LOST',
      // Só há carteira para lead de revendedora.
      onSelect: () =>
        update.mutate(row.id, status, { portfolio: row.resellerId !== null })
    }))

  return (
    <DataTable
      data={rows}
      columns={columns}
      getRowId={(row) => row.id}
      storageKey="admin-leads"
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
          <LeadStatusChip status={row.status} />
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
                value={<LeadStatusChip status={row.status} />}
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
