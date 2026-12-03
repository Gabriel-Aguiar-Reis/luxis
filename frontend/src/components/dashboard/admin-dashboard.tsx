'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  ArrowLeftRight,
  Hourglass,
  Package,
  Receipt,
  ShoppingBag,
  Trophy,
  Undo2,
  Users,
  Wallet
} from 'lucide-react'
import { KpiChart, KpiStat } from '@/components/kpi/kpi'
import {
  chartClassName,
  DashboardLayout,
  DashboardList,
  dayFromApi,
  PeriodToggle,
  type Timeframe,
  useCompare,
  usePeriod,
  useSeries,
  withComparison
} from '@/components/dashboard/dashboard-shared'
import {
  useProductsInStockForMoreThanXDays,
  useReturnsInPeriod,
  useSalesAggregatedByDay,
  useSalesInPeriod,
  useTotalBillingByPeriod,
  useTotalInStockProducts,
  useTotalOwnershipTransfersInPeriod,
  useTotalProductsInStockForMoreThanXDays,
  useTotalProductsWithResellers,
  useTotalReturnsInPeriod,
  useTotalSalesInPeriod
} from '@/hooks/use-kpis'
import { useRouter } from '@/lib/i18n/navigation'
import { useFormatters } from '@/lib/use-formatters'

const STALLED_DAYS = 30

// Vendas que ainda não valem (pendentes) ou foram desfeitas.
const NOT_COUNTED = new Set(['PENDING', 'CANCELLED'])

export function AdminDashboard() {
  const t = useTranslations('Dashboard')
  const f = useFormatters()
  const router = useRouter()
  const compare = useCompare()
  const [timeframe, setTimeframe] = useState<Timeframe>('year')
  const period = usePeriod(timeframe)
  const range = { start: period.start, end: period.end }
  const previous = { start: period.previousStart, end: period.previousEnd }

  const inStock = useTotalInStockProducts()
  const withResellers = useTotalProductsWithResellers()
  const stalledTotal = useTotalProductsInStockForMoreThanXDays(STALLED_DAYS)
  const stalled = useProductsInStockForMoreThanXDays(STALLED_DAYS)

  const salesTotal = useTotalSalesInPeriod(range)
  const salesPrevious = useTotalSalesInPeriod(previous)
  const billing = useTotalBillingByPeriod(range)
  const billingPrevious = useTotalBillingByPeriod(previous)
  const daily = useSalesAggregatedByDay(range)
  const sales = useSalesInPeriod(range)
  const returnsTotal = useTotalReturnsInPeriod(range)
  const returns = useReturnsInPeriod(range)
  const transfers = useTotalOwnershipTransfersInPeriod(range)

  const billingSeries = useSeries(
    period,
    useMemo(
      () =>
        daily.data?.data.map((d) => ({
          date: dayFromApi(d.date),
          value: Number(d.totalAmount) || 0
        })),
      [daily.data]
    )
  )
  const salesSeries = useSeries(
    period,
    useMemo(
      () =>
        daily.data?.data.map((d) => ({
          date: dayFromApi(d.date),
          value: d.sales
        })),
      [daily.data]
    )
  )

  const ticket = (total?: number, count?: number) =>
    total === undefined || count === undefined
      ? undefined
      : count > 0
        ? total / count
        : 0
  const averageTicket = ticket(billing.data?.total, salesTotal.data?.totalSales)
  const averageTicketPrevious = ticket(
    billingPrevious.data?.total,
    salesPrevious.data?.totalSales
  )

  const billingTrend = compare(
    timeframe,
    billing.data?.total,
    billingPrevious.data?.total
  )
  const salesTrend = compare(
    timeframe,
    salesTotal.data?.totalSales,
    salesPrevious.data?.totalSales
  )
  const ticketTrend = compare(timeframe, averageTicket, averageTicketPrevious)

  const recentSales = useMemo(
    () =>
      [...(sales.data?.sales ?? [])]
        .filter((sale) => sale.status !== 'CANCELLED')
        .sort(
          (a, b) =>
            new Date(b.saleDate).getTime() - new Date(a.saleDate).getTime()
        )
        .map((sale) => ({
          id: sale.id,
          label: sale.customerName || sale.customerId,
          hint: `${sale.resellerName} · ${f.relative(sale.saleDate)}`,
          value: f.currency(sale.totalAmount)
        })),
    [sales.data, f]
  )

  const byReseller = useMemo(() => {
    const groups = new Map<
      string,
      { name: string; total: number; count: number }
    >()
    for (const sale of sales.data?.sales ?? []) {
      if (NOT_COUNTED.has(sale.status)) continue
      const group = groups.get(sale.resellerId) ?? {
        name: sale.resellerName,
        total: 0,
        count: 0
      }
      group.total += Number(sale.totalAmount) || 0
      group.count += 1
      groups.set(sale.resellerId, group)
    }
    return [...groups.entries()]
      .sort(([, a], [, b]) => b.total - a.total)
      .map(([id, group]) => ({
        id,
        label: group.name,
        hint: t('units.sales', { count: group.count }),
        value: f.currency(group.total)
      }))
  }, [sales.data, f, t])

  const stalledByModel = useMemo(() => {
    const groups = new Map<
      string,
      { name: string; count: number; value: number }
    >()
    for (const product of stalled.data ?? []) {
      const group = groups.get(product.modelId) ?? {
        name: product.modelName,
        count: 0,
        value: 0
      }
      group.count += 1
      group.value += Number(product.salePrice) || 0
      groups.set(product.modelId, group)
    }
    return [...groups.entries()]
      .sort(([, a], [, b]) => b.count - a.count || b.value - a.value)
      .map(([id, group]) => ({
        id,
        label: group.name,
        hint: f.currency(group.value),
        value: t('units.pieces', { count: group.count })
      }))
  }, [stalled.data, f, t])

  const returnsByReseller = useMemo(() => {
    const groups = new Map<
      string,
      { name: string; pieces: number; value: number; models: Set<string> }
    >()
    for (const item of returns.data?.returns ?? []) {
      const group = groups.get(item.resellerId) ?? {
        name: item.resellerName,
        pieces: 0,
        value: 0,
        models: new Set<string>()
      }
      group.pieces += item.products?.length ?? 0
      for (const product of item.products ?? []) {
        group.models.add(product.productModelName)
        group.value += Number(product.salePrice) || 0
      }
      groups.set(item.resellerId, group)
    }
    return [...groups.entries()]
      .sort(([, a], [, b]) => b.value - a.value || b.pieces - a.pieces)
      .map(([id, group]) => ({
        id,
        label: group.name,
        hint: `${t('units.pieces', { count: group.pieces })} · ${[...group.models].join(', ')}`,
        value: f.currency(group.value)
      }))
  }, [returns.data, t, f])

  return (
    <>
      <PeriodToggle value={timeframe} onChange={setTimeframe} />
      <DashboardLayout
        statsCount={5}
        stats={
          <>
            <KpiStat
              icon={Package}
              hint={t('admin.stats.inStock.hint')}
              info={t('admin.stats.inStock.info')}
              value={f.number(inStock.data)}
              isLoading={inStock.isLoading}
            />
            <KpiStat
              icon={Users}
              hint={t('admin.stats.withResellers.hint')}
              info={t('admin.stats.withResellers.info')}
              value={f.number(withResellers.data)}
              isLoading={withResellers.isLoading}
            />
            <KpiStat
              icon={Receipt}
              hint={t('admin.stats.averageTicket.hint')}
              trend={ticketTrend?.trend}
              info={withComparison(
                t('admin.stats.averageTicket.info'),
                ticketTrend
              )}
              value={f.currency(averageTicket)}
              isLoading={billing.isLoading || salesTotal.isLoading}
            />
            <KpiStat
              icon={Undo2}
              hint={t('admin.stats.returns.hint')}
              info={t('admin.stats.returns.info')}
              value={f.currency(returnsTotal.data?.totalValue)}
              isLoading={returnsTotal.isLoading}
            />
            <KpiStat
              icon={ArrowLeftRight}
              hint={t('admin.stats.transfers.hint')}
              info={t('admin.stats.transfers.info')}
              value={f.number(transfers.data)}
              isLoading={transfers.isLoading}
              className="col-span-2 sm:col-span-1"
            />
          </>
        }
      >
        <KpiChart
          icon={Wallet}
          title={t('admin.billing.title')}
          description={t(`admin.billing.description.${timeframe}`)}
          info={t('admin.billing.info')}
          value={f.currency(billing.data?.total)}
          hint={billingTrend?.hint}
          trend={billingTrend?.trend}
          data={billingSeries}
          formatValue={f.currency}
          isLoading={billing.isLoading || daily.isLoading}
          className={chartClassName}
        />
        <KpiChart
          icon={ShoppingBag}
          title={t('admin.sales.title')}
          description={t(`admin.sales.description.${timeframe}`)}
          info={t('admin.sales.info')}
          value={f.number(salesTotal.data?.totalSales)}
          hint={salesTrend?.hint}
          trend={salesTrend?.trend}
          data={salesSeries}
          variant="bar"
          formatValue={(v) => t('units.sales', { count: v })}
          isLoading={salesTotal.isLoading || daily.isLoading}
          className={chartClassName}
        />
        <DashboardList
          icon={Receipt}
          title={t('admin.recentSales.title')}
          description={t('admin.recentSales.description')}
          info={t('admin.recentSales.info')}
          items={recentSales}
          isLoading={sales.isLoading}
          onSeeMore={() => router.push('/home/sales')}
        />
        <DashboardList
          icon={Trophy}
          title={t('admin.byReseller.title')}
          description={t('admin.byReseller.description')}
          info={t('admin.byReseller.info')}
          items={byReseller}
          isLoading={sales.isLoading}
          onSeeMore={() => router.push('/home/sales')}
        />
        <DashboardList
          icon={Hourglass}
          title={t('admin.stalled.title')}
          description={
            stalledTotal.data === undefined
              ? t('admin.stalled.description', { days: STALLED_DAYS })
              : t('admin.stalled.descriptionCount', {
                  count: stalledTotal.data,
                  days: STALLED_DAYS
                })
          }
          info={t('admin.stalled.info', { days: STALLED_DAYS })}
          items={stalledByModel}
          isLoading={stalled.isLoading}
          onSeeMore={() => router.push('/home/products')}
        />
        <DashboardList
          icon={Undo2}
          title={t('admin.returns.title')}
          description={t('admin.returns.description')}
          info={t('admin.returns.info')}
          items={returnsByReseller}
          isLoading={returns.isLoading}
          onSeeMore={() => router.push('/home/returns')}
        />
      </DashboardLayout>
    </>
  )
}
