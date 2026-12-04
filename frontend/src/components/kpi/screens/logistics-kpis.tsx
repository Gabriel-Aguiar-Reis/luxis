'use client'

import { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarDays,
  CircleCheck,
  Clock,
  Coins,
  PackageCheck,
  PackagePlus,
  Truck,
  Undo2,
  Wallet
} from 'lucide-react'
import { KpiChart, KpiStat } from '@/components/kpi/kpi'
import { KpiStrip } from '@/components/kpi/kpi-strip'
import { useKpiFormat, useNow } from '@/components/kpi/use-kpi-format'
import { useBatchesSummary } from '@/hooks/use-batches'
import { useReturnsValue, useTotalReturnsInPeriod } from '@/hooks/use-kpis'
import { useLogisticsSummary } from '@/hooks/use-shipments'
import {
  returnsMetricsFromSummary,
  shipmentsMetricsFromSummary,
  transfersMetricsFromSummary
} from '@/lib/kpi/summary-metrics'
import { batchesMetrics, monthWindows } from '@/lib/kpi/metrics'
import { useAuthStore } from '@/stores/use-auth-store'

/** Lotes: peças recebidas no mês, custo do mês, custo médio e último lote. */
export function BatchesKpis() {
  const t = useTranslations('PageKpis')
  const f = useKpiFormat()
  const now = useNow()
  const { data: batches, isLoading } = useBatchesSummary()
  const m = useMemo(() => batchesMetrics(batches ?? [], now), [batches, now])

  return (
    <KpiStrip
      id="batches"
      highlight={
        <KpiChart
          icon={PackagePlus}
          title={t('batches.received.title')}
          description={t('batches.received.description')}
          info={t('batches.received.info')}
          value={t('units.pieces', { count: m.piecesThisMonth })}
          hint={f.vsPrevious(m.piecesComparison)}
          trend={m.piecesComparison.trend}
          data={f.series(m.piecesSeries)}
          variant="bar"
          formatValue={(v) => t('units.pieces', { count: v })}
          isLoading={isLoading}
        />
      }
    >
      <KpiStat
        icon={Wallet}
        hint={t('batches.cost.hint')}
        info={t('batches.cost.info')}
        value={f.currency(m.costThisMonth)}
        sub={t('units.batches', { count: m.batchesThisMonth })}
        isLoading={isLoading}
      />
      <KpiStat
        icon={Coins}
        hint={t('batches.unitCost.hint')}
        info={t('batches.unitCost.info')}
        value={f.currency(m.averageUnitCost)}
        sub={t('units.pieces', { count: m.totalPieces })}
        isLoading={isLoading}
      />
      <KpiStat
        icon={CalendarDays}
        hint={t('batches.last.hint')}
        info={t('batches.last.info')}
        value={m.lastBatch ? f.dateShort(m.lastBatch.arrivalDate) : '—'}
        sub={
          m.lastBatch
            ? `${m.lastBatch.supplierName} · ${t('units.pieces', { count: m.lastBatch.totalItems })}`
            : undefined
        }
        isLoading={isLoading}
      />
    </KpiStrip>
  )
}

/** Romaneios: peças enviadas por mês, pendentes, a caminho, entregues e valor em aberto. */
export function ShipmentsKpis() {
  const t = useTranslations('PageKpis')
  const f = useKpiFormat()
  const now = useNow()
  const role = useAuthStore((state) => state.user?.role)
  const isReseller = role === 'RESELLER'
  const { data: summary, isLoading } = useLogisticsSummary()
  const m = useMemo(
    () =>
      shipmentsMetricsFromSummary(
        summary?.shipments ?? { daily: [], byStatus: [] },
        now
      ),
    [summary, now]
  )
  const who = isReseller ? 'reseller' : 'admin'

  return (
    <KpiStrip
      id={`shipments-${who}`}
      highlight={
        <KpiChart
          icon={Truck}
          title={t(`shipments.pieces.title.${who}`)}
          description={t('shipments.pieces.description')}
          info={t(`shipments.pieces.info.${who}`)}
          value={t('units.pieces', { count: m.piecesThisMonth })}
          hint={f.vsPrevious(m.piecesComparison)}
          trend={m.piecesComparison.trend}
          data={f.series(m.piecesSeries)}
          variant="bar"
          formatValue={(v) => t('units.pieces', { count: v })}
          isLoading={isLoading}
        />
      }
    >
      <KpiStat
        icon={Clock}
        hint={t('shipments.pending.hint')}
        info={t(`shipments.pending.info.${who}`)}
        value={f.number(m.pending)}
        sub={t('units.pieces', { count: m.pendingPieces })}
        isLoading={isLoading}
      />
      <KpiStat
        icon={Truck}
        hint={t('shipments.approved.hint')}
        info={t('shipments.approved.info')}
        value={f.number(m.approved)}
        sub={t('units.pieces', { count: m.approvedPieces })}
        isLoading={isLoading}
      />
      <KpiStat
        icon={PackageCheck}
        hint={t('shipments.delivered.hint')}
        info={t('shipments.delivered.info')}
        value={f.number(m.deliveredThisMonth)}
        sub={t('common.thisMonth')}
        isLoading={isLoading}
      />
      <KpiStat
        icon={Wallet}
        hint={t('shipments.openValue.hint')}
        info={t('shipments.openValue.info')}
        value={f.currency(m.openValue)}
        sub={t('units.shipments', { count: m.pending + m.approved })}
        isLoading={isLoading}
      />
    </KpiStrip>
  )
}

function useMonthRange(now: Date) {
  return useMemo(() => {
    const { current } = monthWindows(now)
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)
    return { start: current.start.toISOString(), end: end.toISOString() }
  }, [now])
}

/** Devoluções: peças devolvidas por mês, pendentes, aprovadas e valor do mês. */
export function ReturnsKpis() {
  const t = useTranslations('PageKpis')
  const f = useKpiFormat()
  const now = useNow()
  const role = useAuthStore((state) => state.user?.role)
  const isReseller = role === 'RESELLER'
  const who = isReseller ? 'reseller' : 'admin'
  const range = useMonthRange(now)
  const { data: summary, isLoading } = useLogisticsSummary()
  // Cada perfil só pode chamar o seu endpoint de valor.
  const adminValue = useTotalReturnsInPeriod(
    isReseller ? { start: '', end: '' } : range
  )
  const resellerValue = useReturnsValue(range, { enabled: isReseller })
  const value = isReseller
    ? resellerValue.data?.totalValue
    : adminValue.data?.totalValue
  const valueLoading = isReseller
    ? resellerValue.isLoading
    : adminValue.isLoading
  const m = useMemo(
    () =>
      returnsMetricsFromSummary(
        summary?.returns ?? { daily: [], byStatus: [] },
        now
      ),
    [summary, now]
  )

  return (
    <KpiStrip
      id={`returns-${who}`}
      highlight={
        <KpiChart
          icon={Undo2}
          title={t('returns.pieces.title')}
          description={t('returns.pieces.description')}
          info={t(`returns.pieces.info.${who}`)}
          value={t('units.pieces', { count: m.piecesThisMonth })}
          hint={f.vsPrevious(m.piecesComparison)}
          trend={m.piecesComparison.trend}
          data={f.series(m.piecesSeries)}
          variant="bar"
          formatValue={(v) => t('units.pieces', { count: v })}
          isLoading={isLoading}
        />
      }
    >
      <KpiStat
        icon={Clock}
        hint={t('returns.pending.hint')}
        info={t(`returns.pending.info.${who}`)}
        value={f.number(m.pending)}
        sub={t('units.pieces', { count: m.pendingPieces })}
        isLoading={isLoading}
      />
      <KpiStat
        icon={CircleCheck}
        hint={t('returns.approved.hint')}
        info={t('returns.approved.info')}
        value={f.number(m.approved)}
        sub={t('units.pieces', { count: m.approvedPieces })}
        isLoading={isLoading}
      />
      <KpiStat
        icon={Wallet}
        hint={t('returns.value.hint')}
        info={t(`returns.value.info.${who}`)}
        value={f.currency(value)}
        sub={t('common.thisMonth')}
        isLoading={valueLoading}
      />
    </KpiStrip>
  )
}

/** Transferências: finalizadas por mês, pendentes e aprovadas; valor (admin) ou recebidas/enviadas (revendedora). */
export function TransfersKpis() {
  const t = useTranslations('PageKpis')
  const f = useKpiFormat()
  const now = useNow()
  const user = useAuthStore((state) => state.user)
  const isReseller = user?.role === 'RESELLER'
  const who = isReseller ? 'reseller' : 'admin'
  const { data: summary, isLoading } = useLogisticsSummary()
  const m = useMemo(
    () =>
      transfersMetricsFromSummary(
        summary?.transfers ?? { daily: [], byStatus: [] },
        now,
        user?.id
      ),
    [summary, now, user?.id]
  )

  return (
    <KpiStrip
      id={`transfers-${who}`}
      highlight={
        <KpiChart
          icon={ArrowLeftRight}
          title={t('transfers.finished.title')}
          description={t('transfers.finished.description')}
          info={t(`transfers.finished.info.${who}`)}
          value={f.number(m.finishedThisMonth)}
          hint={f.vsPrevious(m.finishedComparison)}
          trend={m.finishedComparison.trend}
          data={f.series(m.finishedSeries)}
          variant="bar"
          formatValue={(v) => t('units.transfers', { count: v })}
          isLoading={isLoading}
        />
      }
    >
      <KpiStat
        icon={Clock}
        hint={t('transfers.pending.hint')}
        info={t(`transfers.pending.info.${who}`)}
        value={f.number(m.pending)}
        isLoading={isLoading}
      />
      <KpiStat
        icon={CircleCheck}
        hint={t('transfers.approved.hint')}
        info={t('transfers.approved.info')}
        value={f.number(m.approved)}
        isLoading={isLoading}
      />
      {isReseller ? (
        <KpiStat
          icon={ArrowDownLeft}
          hint={t('transfers.received.hint')}
          info={t('transfers.received.info')}
          value={f.number(m.received)}
          isLoading={isLoading}
        />
      ) : (
        <KpiStat
          icon={Wallet}
          hint={t('transfers.value.hint')}
          info={t('transfers.value.info')}
          value={f.currency(m.valueThisMonth)}
          sub={t('common.thisMonth')}
          isLoading={isLoading}
        />
      )}
      {isReseller && (
        <KpiStat
          icon={ArrowUpRight}
          hint={t('transfers.sent.hint')}
          info={t('transfers.sent.info')}
          value={f.number(m.sent)}
          isLoading={isLoading}
        />
      )}
    </KpiStrip>
  )
}
