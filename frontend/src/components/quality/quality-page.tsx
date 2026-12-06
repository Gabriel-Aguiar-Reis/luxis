'use client'

import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, ShieldOff } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { OccurrenceStatus, QualityOccurrenceDto } from '@/api/model'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { ListSkeleton } from '@/components/ui/list-skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { HeaderActions } from '@/components/layout/page-shell'
import { DispatchCreateDialog } from '@/components/quality/dispatch-dialog'
import { DispatchDetailDialog } from '@/components/quality/dispatch-detail-dialog'
import { DispatchesTable } from '@/components/quality/dispatches-table'
import { OccurrencesTable } from '@/components/quality/occurrences-table'
import { QualityConfirmDialog } from '@/components/quality/confirm-dialog'
import { SupplierSummary } from '@/components/quality/supplier-summary'
import {
  useAddOccurrences,
  useCancelOccurrence,
  useCreateDispatch,
  useDiscardOccurrence,
  useQualityOccurrences,
  useSupplierDispatches,
  useSupplierQuality
} from '@/hooks/use-quality'
import { useGetSuppliers } from '@/hooks/use-suppliers'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'

const FILTERS: (OccurrenceStatus | 'ALL')[] = [
  'OPEN',
  'CLOSED',
  'CANCELLED',
  'ALL'
]

/**
 * Tela de Qualidade (ADMIN e ASSISTANT). Quem não tem acesso vê um aviso e
 * nenhuma API é chamada: o conteúdo (e seus hooks) só monta depois da checagem.
 */
export function QualityPage() {
  const t = useTranslations('QualityPage')
  const storedRole = useAuthStore((state) => state.user?.role)
  // Só confia no papel depois de montar: evita hidratação divergente e chamadas de quem não pode.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const role = mounted ? storedRole : undefined

  if (!mounted) return null
  if (!can(role, 'read', 'quality')) {
    return (
      <EmptyState
        icon={ShieldOff}
        title={t('noAccessTitle')}
        description={t('noAccessDescription')}
      />
    )
  }
  return <QualityContent />
}

function QualityContent() {
  const t = useTranslations('QualityPage')
  const tOcc = useTranslations('QualityOccurrences')
  const queryClient = useQueryClient()
  const role = useAuthStore((state) => state.user?.role)
  const canManage = can(role, 'create', 'quality')
  const showCosts = can(role, 'read', 'quality')

  const [tab, setTab] = useState('occurrences')
  const [filter, setFilter] = useState<OccurrenceStatus | 'ALL'>('OPEN')
  const [creating, setCreating] = useState(false)
  const [viewingDispatch, setViewingDispatch] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<{
    kind: 'cancel' | 'discard'
    occurrence: QualityOccurrenceDto
  } | null>(null)

  const occurrences = useQualityOccurrences(
    filter === 'ALL' ? {} : { status: filter }
  )
  const dispatches = useSupplierDispatches({})
  const summary = useSupplierQuality()
  const { data: suppliers } = useGetSuppliers()

  const createDispatch = useCreateDispatch(queryClient)
  const addOccurrences = useAddOccurrences(queryClient)
  const cancelOccurrence = useCancelOccurrence(queryClient)
  const discardOccurrence = useDiscardOccurrence(queryClient)

  const runConfirmed = () => {
    if (!confirming) return
    const { kind, occurrence } = confirming
    if (kind === 'cancel') cancelOccurrence.mutate({ id: occurrence.id })
    else discardOccurrence.mutate({ id: occurrence.id })
    setConfirming(null)
  }

  const panel = (
    query: { isLoading: boolean; isError: boolean; refetch: () => unknown },
    content: React.ReactNode
  ) => {
    if (query.isLoading) return <ListSkeleton />
    if (query.isError) {
      return (
        <ErrorState
          description={t('loadError')}
          onRetry={() => query.refetch()}
        />
      )
    }
    return content
  }

  return (
    <>
      <HeaderActions>
        {canManage && (
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus />
            <span className="hidden sm:inline">{t('newDispatch')}</span>
          </Button>
        )}
      </HeaderActions>

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="occurrences">{t('tabs.occurrences')}</TabsTrigger>
          <TabsTrigger value="dispatches">{t('tabs.dispatches')}</TabsTrigger>
          <TabsTrigger value="suppliers">{t('tabs.suppliers')}</TabsTrigger>
        </TabsList>

        <TabsContent value="occurrences" className="space-y-3">
          <p className="text-muted-foreground text-sm">
            {t('occurrencesHint')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((item) => (
              <Button
                key={item}
                size="sm"
                variant={filter === item ? 'secondary' : 'outline'}
                aria-pressed={filter === item}
                onClick={() => setFilter(item)}
              >
                {item === 'ALL' ? tOcc('filterAll') : tOcc(`statuses.${item}`)}
              </Button>
            ))}
          </div>
          {panel(
            occurrences,
            <OccurrencesTable
              occurrences={occurrences.data ?? []}
              showCosts={showCosts}
              onCancel={
                canManage
                  ? (occurrence) =>
                      setConfirming({ kind: 'cancel', occurrence })
                  : undefined
              }
              onDiscard={
                canManage
                  ? (occurrence) =>
                      setConfirming({ kind: 'discard', occurrence })
                  : undefined
              }
            />
          )}
        </TabsContent>

        <TabsContent value="dispatches" className="space-y-3">
          <p className="text-muted-foreground text-sm">{t('dispatchesHint')}</p>
          {panel(
            dispatches,
            <DispatchesTable
              dispatches={dispatches.data ?? []}
              onOpen={(dispatch) => setViewingDispatch(dispatch.id)}
            />
          )}
        </TabsContent>

        <TabsContent value="suppliers" className="space-y-3">
          <p className="text-muted-foreground text-sm">{t('suppliersHint')}</p>
          {panel(
            summary,
            <SupplierSummary
              suppliers={summary.data ?? []}
              showCosts={showCosts}
            />
          )}
        </TabsContent>
      </Tabs>

      <DispatchCreateDialog
        isOpen={creating}
        suppliers={(suppliers ?? []).map((s) => ({
          id: s.id,
          name: s.name.value
        }))}
        busy={createDispatch.isPending || addOccurrences.isPending}
        onClose={() => setCreating(false)}
        onSubmit={async (dto, occurrenceIds) => {
          try {
            const created = await createDispatch.mutateAsync({ data: dto })
            const id = (created as { data?: { id?: string } }).data?.id
            if (id) {
              await addOccurrences.mutateAsync({
                id,
                data: { occurrenceIds }
              })
              setTab('dispatches')
              setViewingDispatch(id)
            }
          } catch {
            // O aviso de erro já saiu no toast do hook.
          }
        }}
      />

      <DispatchDetailDialog
        dispatchId={viewingDispatch}
        showCosts={showCosts}
        onClose={() => setViewingDispatch(null)}
      />

      <QualityConfirmDialog
        open={confirming !== null}
        title={confirming ? tOcc(`${confirming.kind}Title`) : ''}
        description={confirming ? tOcc(`${confirming.kind}Description`) : ''}
        backLabel={tOcc('back')}
        confirmLabel={tOcc('confirm')}
        destructive={confirming?.kind === 'discard'}
        onConfirm={runConfirmed}
        onCancel={() => setConfirming(null)}
      />
    </>
  )
}
