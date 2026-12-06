'use client'

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import type { QualityOccurrenceDto } from '@/api/model'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { OccurrencePicker } from '@/components/quality/occurrence-picker'
import { QualityConfirmDialog } from '@/components/quality/confirm-dialog'
import { ResolveItemDialog } from '@/components/quality/resolve-item-dialog'
import {
  useAddOccurrences,
  useBusyOccurrenceIds,
  useCancelDispatch,
  useCloseDispatch,
  useQualityOccurrences,
  useRemoveOccurrence,
  useResolveItem,
  useSendDispatch,
  useSupplierDispatch
} from '@/hooks/use-quality'
import { useFormatters } from '@/lib/use-formatters'
import { formatDaysAtSupplier, isOverdue, pieceTotalCost } from '@/lib/quality'

type Confirm = 'send' | 'close' | 'cancel' | null

/** Remessa aberta: monta, envia, confere peça a peça, encerra ou cancela. */
export function DispatchDetailDialog({
  dispatchId,
  showCosts,
  onClose
}: {
  dispatchId: string | null
  showCosts: boolean
  onClose: () => void
}) {
  const t = useTranslations('QualityDispatch')
  const tOcc = useTranslations('QualityOccurrences')
  const f = useFormatters()
  const queryClient = useQueryClient()
  const { data: dispatch, isLoading } = useSupplierDispatch(dispatchId)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [resolving, setResolving] = useState<QualityOccurrenceDto | null>(null)
  const [adding, setAdding] = useState(false)
  const [toAdd, setToAdd] = useState<string[]>([])

  const send = useSendDispatch(queryClient)
  const closeDispatch = useCloseDispatch(queryClient)
  const cancel = useCancelDispatch(queryClient)
  const remove = useRemoveOccurrence(queryClient)
  const add = useAddOccurrences(queryClient)
  const resolve = useResolveItem(queryClient)

  const isOpenDispatch = dispatch?.status === 'OPEN'
  const isSent = dispatch?.status === 'SENT'
  const supplierId = dispatch?.supplierId ?? ''
  const { data: openOccurrences } = useQualityOccurrences(
    { status: 'OPEN', supplierId },
    adding && !!supplierId
  )
  const busyIds = useBusyOccurrenceIds(supplierId, adding)
  const addable = (openOccurrences ?? []).filter(
    (occ) => !busyIds.ids.has(occ.id)
  )

  const runConfirmed = () => {
    if (!dispatch || !confirm) return
    const id = dispatch.id
    if (confirm === 'send') send.mutate({ id })
    if (confirm === 'close') closeDispatch.mutate({ id })
    if (confirm === 'cancel') {
      cancel.mutate({ id }, { onSuccess: () => onClose() })
    }
    setConfirm(null)
  }

  const confirmTexts = {
    send: [t('sendConfirmTitle'), t('sendConfirmDescription')],
    close: [t('closeConfirmTitle'), t('closeHint')],
    cancel: [t('cancelConfirmTitle'), t('cancelConfirmDescription')]
  } as const

  return (
    <>
      <Dialog open={!!dispatchId} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {t('detailTitle', { supplier: dispatch?.supplierName ?? '…' })}
            </DialogTitle>
            <DialogDescription>
              {dispatch
                ? t('detailDescription', {
                    returned: dispatch.returnedCount,
                    items: dispatch.itemCount,
                    pending: dispatch.pendingCount
                  })
                : ''}
            </DialogDescription>
          </DialogHeader>

          {isLoading || !dispatch ? (
            <Skeleton className="h-32 w-full" />
          ) : dispatch.items.length === 0 ? (
            <p className="text-muted-foreground py-4 text-center text-sm">
              {t('emptyItems')}
            </p>
          ) : (
            <ul className="divide-y rounded-md border">
              {dispatch.items.map((item) => {
                const occ = item.occurrence
                const days = formatDaysAtSupplier(occ.daysAtSupplier)
                const done = occ.status !== 'OPEN'
                return (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center gap-3 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-medium tabular">
                        {occ.serialNumber}
                        <span className="text-muted-foreground ml-2 text-xs font-normal">
                          {occ.modelName}
                        </span>
                      </div>
                      <div className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs">
                        <span>{tOcc(`reasons.${occ.reason}`)}</span>
                        {item.sentAt && (
                          <span>
                            · {t('sentAt', { date: f.date(item.sentAt) })}
                          </span>
                        )}
                        {item.returnedAt && (
                          <span>
                            ·{' '}
                            {t('returnedAt', { date: f.date(item.returnedAt) })}
                          </span>
                        )}
                        {occ.daysAtSupplier != null && !done && (
                          <span>· {tOcc(days.key, { count: days.count })}</span>
                        )}
                        {!done && isOverdue(occ.daysAtSupplier) && (
                          <Badge variant="destructive">{tOcc('overdue')}</Badge>
                        )}
                      </div>
                    </div>
                    {done ? (
                      <div className="text-right text-xs">
                        <div>
                          {occ.outcome ? tOcc(`outcomes.${occ.outcome}`) : ''}
                        </div>
                        {showCosts && (
                          <div className="text-muted-foreground tabular">
                            {f.currency(
                              pieceTotalCost(occ.unitCost, occ.supplierCost)
                            )}
                          </div>
                        )}
                      </div>
                    ) : isSent && !item.returnedAt ? (
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">{t('pendingBadge')}</Badge>
                        <Button size="sm" onClick={() => setResolving(occ)}>
                          {t('resolve')}
                        </Button>
                      </div>
                    ) : isOpenDispatch ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          remove.mutate({
                            id: dispatch.id,
                            occurrenceId: occ.id
                          })
                        }
                      >
                        {t('remove')}
                      </Button>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}

          {adding && isOpenDispatch && (
            <div className="space-y-2">
              <OccurrencePicker
                occurrences={addable}
                selected={toAdd}
                onChange={setToAdd}
              />
              <Button
                size="sm"
                disabled={toAdd.length === 0 || add.isPending}
                onClick={() => {
                  add.mutate(
                    { id: dispatch.id, data: { occurrenceIds: toAdd } },
                    {
                      onSuccess: () => {
                        setToAdd([])
                        setAdding(false)
                      }
                    }
                  )
                }}
              >
                {t('addSubmit')}
              </Button>
            </div>
          )}

          {dispatch && (isOpenDispatch || isSent) && (
            <DialogFooter className="gap-2 sm:justify-between">
              {isOpenDispatch ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setConfirm('cancel')}
                >
                  {t('cancelDispatch')}
                </Button>
              ) : (
                <span />
              )}
              <div className="flex flex-col gap-2 sm:flex-row">
                {isOpenDispatch && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setAdding((value) => !value)}
                    >
                      {t('addPieces')}
                    </Button>
                    <Button
                      type="button"
                      disabled={dispatch.itemCount === 0}
                      onClick={() => setConfirm('send')}
                    >
                      {t('send')}
                    </Button>
                  </>
                )}
                {isSent && (
                  <Button type="button" onClick={() => setConfirm('close')}>
                    {t('close')}
                  </Button>
                )}
              </div>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      <ResolveItemDialog
        isOpen={!!resolving}
        occurrence={resolving}
        busy={resolve.isPending}
        onClose={() => setResolving(null)}
        onSubmit={(occurrenceId, dto) => {
          const item = dispatch?.items.find(
            (entry) => entry.occurrence.id === occurrenceId
          )
          if (item) resolve.mutate({ id: item.id, data: dto })
        }}
      />

      <QualityConfirmDialog
        open={confirm !== null}
        title={confirm ? confirmTexts[confirm][0] : ''}
        description={confirm ? confirmTexts[confirm][1] : ''}
        backLabel={t('back')}
        confirmLabel={t('confirm')}
        destructive={confirm === 'cancel'}
        onConfirm={runConfirmed}
        onCancel={() => setConfirm(null)}
      />
    </>
  )
}
