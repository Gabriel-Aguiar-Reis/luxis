'use client'

import { useMemo, useState } from 'react'
import { Check, Copy, KeyRound, Mail, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  useApprovePasswordResetRequest,
  useGetPasswordResetRequests,
  usePasswordResetHelpers,
  useRejectPasswordResetRequest
} from '@/hooks/use-password-reset-requests'
import type {
  PasswordResetRequest,
  PasswordResetRequestStatus
} from '@/lib/api-types'
import { formatBrPhone } from '@/lib/format-phone'
import { useFormatters } from '@/lib/use-formatters'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import {
  type DataTableAction,
  DataTable
} from '@/components/data-table/data-table'
import { createDataTableColumnHelper } from '@/components/data-table/features'
import {
  DetailActions,
  DetailBody,
  DetailDivider,
  DetailField,
  DetailFooter,
  DetailHeader,
  DetailPanel,
  DetailSection,
  DetailStamp,
  DetailStats
} from '@/components/data-table/detail-panel'
import { useRegisterCommandRecords } from '@/components/layout/command-menu'

type RequestRow = Omit<
  PasswordResetRequest,
  'approvedAt' | 'rejectedAt' | 'completedAt'
> & {
  emailLabel: string
  phoneLabel: string
  approvedAt: string | null
  rejectedAt: string | null
  completedAt: string | null
}

const STATUSES: PasswordResetRequestStatus[] = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'COMPLETED'
]

const statusStyles: Record<
  PasswordResetRequestStatus,
  {
    badge: string
    dot: string
    tone: 'warning' | 'info' | 'danger' | 'success'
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
  REJECTED: {
    badge: 'bg-badge-6 text-badge-text-6',
    dot: 'bg-badge-text-6',
    tone: 'danger'
  },
  COMPLETED: {
    badge: 'bg-badge-4 text-badge-text-4',
    dot: 'bg-badge-text-4',
    tone: 'success'
  }
}

const helper = createDataTableColumnHelper<RequestRow>()
const EMPTY: never[] = []

function StatusPill({
  status,
  label
}: {
  status: PasswordResetRequestStatus
  label: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        statusStyles[status]?.badge
      )}
    >
      {label}
    </span>
  )
}

/** Pedidos de "esqueci a senha": aprovar, negar e copiar o link. */
export function PasswordResetRequestsTable() {
  const t = useTranslations('PasswordResetTable')
  const tUi = useTranslations('UsersUi')
  const tConfirm = useTranslations('Confirm')
  const f = useFormatters()
  const [confirmAction, setConfirmAction] = useState<{
    id: string
    name: string
    kind: 'approve' | 'reject'
  } | null>(null)
  const {
    data: requests,
    isLoading,
    isError,
    refetch
  } = useGetPasswordResetRequests()
  const { mutate: approveRequest } = useApprovePasswordResetRequest()
  const { mutate: rejectRequest } = useRejectPasswordResetRequest()
  const { copyResetLink } = usePasswordResetHelpers()

  const rows = useMemo<RequestRow[]>(
    () =>
      (requests ?? EMPTY).map((request: PasswordResetRequest) => ({
        ...request,
        emailLabel: request.email?.value ?? '',
        phoneLabel: request.phone?.value
          ? formatBrPhone(request.phone.value)
          : '',
        approvedAt: request.approvedAt ?? null,
        rejectedAt: request.rejectedAt ?? null,
        completedAt: request.completedAt ?? null
      })),
    [requests]
  )

  useRegisterCommandRecords(
    rows.length
      ? {
          label: t('records'),
          icon: KeyRound,
          records: rows.map((row) => ({
            id: row.id,
            label: row.username,
            description: `${t(`statuses.${row.status}`)} · ${f.date(row.createdAt)}`
          }))
        }
      : null
  )

  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor('username', {
          header: t('name'),
          size: 220,
          meta: { label: t('name') },
          cell: ({ getValue }) => (
            <span className="flex items-center gap-2.5">
              <span className="bg-primary/10 text-primary flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                {getValue().slice(0, 1).toUpperCase()}
              </span>
              <span className="truncate font-medium">{getValue()}</span>
            </span>
          )
        }),
        helper.accessor('emailLabel', {
          id: 'email',
          header: t('email'),
          size: 240,
          meta: { label: t('email') },
          cell: ({ getValue }) => (
            <span className="text-muted-foreground truncate">{getValue()}</span>
          )
        }),
        helper.accessor('phoneLabel', {
          id: 'phone',
          header: t('phone'),
          size: 160,
          meta: { label: t('phone') },
          cell: ({ getValue }) => (
            <span className="text-muted-foreground tabular">{getValue()}</span>
          )
        }),
        helper.accessor('status', {
          header: t('status'),
          size: 130,
          meta: {
            label: t('status'),
            format: (v) => t(`statuses.${v as PasswordResetRequestStatus}`),
            export: {
              value: (row: RequestRow) => t(`statuses.${row.status}`)
            },
            filter: {
              variant: 'select',
              options: STATUSES.map((status) => ({
                value: status,
                label: t(`statuses.${status}`),
                dotClassName: statusStyles[status].dot
              }))
            }
          },
          cell: ({ getValue }) => (
            <StatusPill
              status={getValue()}
              label={t(`statuses.${getValue()}`)}
            />
          )
        }),
        helper.accessor('createdAt', {
          header: t('createdAt'),
          size: 170,
          sortFn: 'datetime',
          meta: {
            label: t('createdAt'),
            export: { format: 'date' },
            filter: { variant: 'date' },
            format: (v) => f.dateTime(v as string)
          },
          cell: ({ getValue }) => (
            <span className="text-muted-foreground tabular">
              {f.dateTime(getValue())}
            </span>
          )
        })
      ]),
    [t, f]
  )

  const rowActions = (row: RequestRow): DataTableAction[] => [
    ...(row.status === 'PENDING'
      ? [
          {
            id: 'approve',
            label: tUi('approve'),
            icon: Check,
            primary: true,
            onSelect: () =>
              setConfirmAction({
                id: row.id,
                name: row.username,
                kind: 'approve'
              })
          },
          {
            id: 'reject',
            label: tUi('reject'),
            icon: X,
            destructive: true,
            onSelect: () =>
              setConfirmAction({
                id: row.id,
                name: row.username,
                kind: 'reject'
              })
          }
        ]
      : []),
    ...(row.status === 'APPROVED'
      ? [
          {
            id: 'copy',
            label: tUi('copyLink'),
            icon: Copy,
            primary: true,
            onSelect: () => copyResetLink(row.token)
          }
        ]
      : []),
    ...(row.emailLabel
      ? [
          {
            id: 'email',
            label: row.emailLabel,
            icon: Mail,
            separator: true,
            onSelect: () => window.open(`mailto:${row.emailLabel}`)
          }
        ]
      : [])
  ]

  if (isError) {
    return (
      <div className="p-4">
        <ErrorState onRetry={() => refetch()} />
      </div>
    )
  }

  return (
    <>
      <DataTable
        data={rows}
        columns={columns}
        getRowId={(row) => row.id}
        storageKey="admin-password-resets"
        exportFileName={t('exportFileName')}
        isLoading={isLoading}
        emptyState={
          <EmptyState
            icon={KeyRound}
            title={tUi('passwordsEmpty')}
            description={tUi('passwordsHelp')}
          />
        }
        searchPlaceholder={t('search')}
        initialSorting={[{ id: 'createdAt', desc: true }]}
        views={[
          {
            id: 'open',
            label: t('viewOpen'),
            filter: (row) => row.status !== 'COMPLETED'
          },
          {
            id: 'pending',
            label: t('viewPending'),
            filter: (row) => row.status === 'PENDING'
          },
          {
            id: 'approved',
            label: t('viewApproved'),
            filter: (row) => row.status === 'APPROVED'
          },
          { id: 'all', label: t('viewAll') }
        ]}
        rowActions={rowActions}
        detailLabel={(row) => row.username}
        renderMobileItem={(row) => (
          <div className="flex items-center gap-3">
            <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
              {row.username.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{row.username}</div>
              <div className="text-muted-foreground truncate text-xs">
                {f.dateTime(row.createdAt)}
              </div>
            </div>
            <StatusPill
              status={row.status}
              label={t(`statuses.${row.status}`)}
            />
          </div>
        )}
        renderDetail={(row, ctx) => (
          <DetailPanel>
            <DetailHeader
              overline={t('overline')}
              title={row.username}
              subtitle={row.emailLabel}
              onClose={ctx.close}
              onNext={ctx.next}
              onPrevious={ctx.previous}
            />
            <DetailStats
              items={[
                { label: t('createdAt'), value: f.dateShort(row.createdAt) },
                {
                  label:
                    row.status === 'REJECTED'
                      ? t('rejectedAt')
                      : t('approvedAt'),
                  value: f.dateShort(
                    row.status === 'REJECTED' ? row.rejectedAt : row.approvedAt
                  )
                },
                { label: t('completedAt'), value: f.dateShort(row.completedAt) }
              ]}
            />
            <DetailDivider />
            <DetailBody>
              <DetailSection title={t('contact')}>
                <DetailField label={t('email')} value={row.emailLabel || '—'} />
                <DetailField label={t('phone')} value={row.phoneLabel || '—'} />
              </DetailSection>
              <DetailSection title={t('timeline')}>
                <DetailField
                  label={t('createdAt')}
                  value={f.dateTime(row.createdAt)}
                />
                {row.approvedAt && (
                  <DetailField
                    label={t('approvedAt')}
                    value={f.dateTime(row.approvedAt)}
                  />
                )}
                {row.rejectedAt && (
                  <DetailField
                    label={t('rejectedAt')}
                    value={f.dateTime(row.rejectedAt)}
                  />
                )}
                {row.completedAt && (
                  <DetailField
                    label={t('completedAt')}
                    value={f.dateTime(row.completedAt)}
                  />
                )}
              </DetailSection>
              <DetailSection title={t('howItWorks')}>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {tUi('passwordsHelp')}
                </p>
              </DetailSection>
            </DetailBody>
            <DetailDivider />
            <DetailFooter>
              <DetailStamp
                tone={statusStyles[row.status]?.tone ?? 'neutral'}
                label={t(`statuses.${row.status}`)}
                description={t(`statusDescriptions.${row.status}`)}
              />
              <DetailActions actions={rowActions(row)} />
            </DetailFooter>
          </DetailPanel>
        )}
      />

      <AlertDialog
        open={confirmAction !== null}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.kind === 'approve'
                ? tConfirm('passwordApproveTitle')
                : tConfirm('passwordRejectTitle')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.kind === 'approve'
                ? tConfirm('passwordApproveDescription', {
                    name: confirmAction.name
                  })
                : tConfirm('passwordRejectDescription', {
                    name: confirmAction?.name ?? ''
                  })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() => setConfirmAction(null)}
            >
              {tConfirm('back')}
            </Button>
            <Button
              variant={
                confirmAction?.kind === 'reject' ? 'destructive' : 'default'
              }
              className="min-h-11"
              onClick={() => {
                if (confirmAction?.kind === 'approve') {
                  approveRequest(confirmAction.id)
                } else if (confirmAction) {
                  rejectRequest(confirmAction.id)
                }
                setConfirmAction(null)
              }}
            >
              {confirmAction?.kind === 'approve'
                ? tConfirm('approve')
                : tConfirm('reject')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
