'use client'

import { useMemo, useState } from 'react'
import { differenceInCalendarDays } from 'date-fns'
import { useTranslations } from 'next-intl'
import {
  Boxes,
  Gem,
  Hourglass,
  Package,
  Receipt,
  ShoppingBag,
  Trophy,
  Undo2,
  Wallet
} from 'lucide-react'
import { KpiChart, KpiStat } from '@/components/kpi/kpi'
import {
  chartClassName,
  DashboardLayout,
  DashboardList,
  isInRange,
  PeriodToggle,
  type Timeframe,
  useCompare,
  usePeriod,
  useSeries,
  withComparison
} from '@/components/dashboard/dashboard-shared'
import {
  useAverageTicket,
  useCurrentInventory,
  useLongestTimeInInventory,
  useMonthlySales,
  useReturnsValue,
  useTopSellingProducts
} from '@/hooks/use-kpis'
import type { GetSaleDto } from '@/api/model'
import { useGetSales } from '@/hooks/use-sales'
import { useRouter } from '@/lib/i18n/navigation'
import { useFormatters } from '@/lib/use-formatters'

// Vendas que ainda não valem (pendentes) ou foram desfeitas.
const NOT_COUNTED = new Set(['PENDING', 'CANCELLED'])

const revenueOf = (sale: GetSaleDto) => Number(sale.totalAmount) || 0
const piecesOf = (sale: GetSaleDto) => sale.products?.length ?? 0

export function ResellerDashboard() {
  const t = useTranslations('Dashboard')
  const f = useFormatters()
  const router = useRouter()
  const compare = useCompare()
  const [timeframe, setTimeframe] = useState<Timeframe>('month')
  const period = usePeriod(timeframe)
  const range = { start: period.start, end: period.end }
  const previous = { start: period.previousStart, end: period.previousEnd }

  const monthly = useMonthlySales(range)
  const monthlyPrevious = useMonthlySales(previous)
  const ticket = useAverageTicket(range)
  const ticketPrevious = useAverageTicket(previous)
  const inventory = useCurrentInventory()
  const returns = useReturnsValue(range)
  const topProducts = useTopSellingProducts(range)
  const longest = useLongestTimeInInventory()
  const sales = useGetSales()

  const countSales = (data?: { countSales: number }[]) =>
    data?.reduce((acc, item) => acc + (item.countSales || 0), 0)
  const salesCount = countSales(monthly.data)
  const salesTrend = compare(
    timeframe,
    salesCount,
    countSales(monthlyPrevious.data)
  )
  const ticketTrend = compare(timeframe, ticket.data, ticketPrevious.data)

  const piecesInStock = inventory.data?.reduce(
    (acc, model) => acc + (model.quantity || 0),
    0
  )

  const counted = useMemo(
    () => (sales.data ?? []).filter((sale) => !NOT_COUNTED.has(sale.status)),
    [sales.data]
  )
  const current = useMemo(
    () =>
      counted.filter((sale) =>
        isInRange(sale.saleDate, period.start, period.end)
      ),
    [counted, period]
  )
  const before = useMemo(
    () =>
      counted.filter((sale) =>
        isInRange(sale.saleDate, period.previousStart, period.previousEnd)
      ),
    [counted, period]
  )
  const sum = (list: GetSaleDto[], fn: (sale: GetSaleDto) => number) =>
    sales.data ? list.reduce((acc, sale) => acc + fn(sale), 0) : undefined

  const revenue = sum(current, revenueOf)
  const revenueTrend = compare(timeframe, revenue, sum(before, revenueOf))
  const pieces = sum(current, piecesOf)
  const piecesTrend = compare(timeframe, pieces, sum(before, piecesOf))

  const revenueSeries = useSeries(
    period,
    useMemo(
      () =>
        sales.data &&
        current.map((s) => ({
          date: new Date(s.saleDate),
          value: revenueOf(s)
        })),
      [sales.data, current]
    )
  )
  const piecesSeries = useSeries(
    period,
    useMemo(
      () =>
        sales.data &&
        current.map((s) => ({
          date: new Date(s.saleDate),
          value: piecesOf(s)
        })),
      [sales.data, current]
    )
  )

  const recentSales = useMemo(
    () =>
      (sales.data ?? [])
        .filter(
          (sale) =>
            sale.status !== 'CANCELLED' &&
            isInRange(sale.saleDate, period.start, period.end)
        )
        .sort(
          (a, b) =>
            new Date(b.saleDate).getTime() - new Date(a.saleDate).getTime()
        )
        .map((sale) => ({
          id: sale.id,
          label: sale.customerName || sale.customerId,
          hint: `${t('units.pieces', { count: sale.products?.length ?? 0 })} · ${f.relative(sale.saleDate)}`,
          value: f.currency(sale.totalAmount)
        })),
    [sales.data, period, f, t]
  )

  const topItems = useMemo(
    () =>
      [...(topProducts.data ?? [])]
        .sort((a, b) => Number(b.totalValue) - Number(a.totalValue))
        .map((product) => ({
          id: product.modelId,
          label: product.modelName,
          hint: t('units.pieces', { count: product.quantity }),
          value: f.currency(product.totalValue)
        })),
    [topProducts.data, f, t]
  )

  const longestItems = useMemo(() => {
    const today = new Date()
    const acquired = (value?: string) =>
      value ? new Date(value).getTime() : Number.NaN
    const list = longest.data ?? []
    // A API já manda do mais antigo ao mais novo; só reordena se vier a data.
    const sorted = list.every((p) => !Number.isNaN(acquired(p.dateAcquired)))
      ? [...list].sort(
          (a, b) => acquired(a.dateAcquired) - acquired(b.dateAcquired)
        )
      : list
    return sorted.map((product) => {
      const time = acquired(product.dateAcquired)
      return {
        id: product.id,
        label: product.modelName,
        hint: product.serialNumber,
        value: Number.isNaN(time)
          ? f.currency(product.salePrice)
          : t('units.days', {
              count: differenceInCalendarDays(today, time)
            })
      }
    })
  }, [longest.data, f, t])

  const stockItems = useMemo(
    () =>
      [...(inventory.data ?? [])]
        .sort((a, b) => b.quantity - a.quantity)
        .map((model) => ({
          id: model.modelId,
          label: model.modelName,
          hint: f.currency(
            model.products?.reduce(
              (acc, product) => acc + (Number(product.salePrice) || 0),
              0
            )
          ),
          value: t('units.pieces', { count: model.quantity })
        })),
    [inventory.data, f, t]
  )

  return (
    <>
      <PeriodToggle value={timeframe} onChange={setTimeframe} />
      <DashboardLayout
        statsCount={5}
        stats={
          <>
            <KpiStat
              icon={ShoppingBag}
              hint={t('reseller.stats.sales.hint')}
              trend={salesTrend?.trend}
              info={withComparison(t('reseller.stats.sales.info'), salesTrend)}
              value={f.number(salesCount)}
              isLoading={monthly.isLoading}
            />
            <KpiStat
              icon={Receipt}
              hint={t('reseller.stats.averageTicket.hint')}
              trend={ticketTrend?.trend}
              info={withComparison(
                t('reseller.stats.averageTicket.info'),
                ticketTrend
              )}
              value={f.currency(ticket.data)}
              isLoading={ticket.isLoading}
            />
            <KpiStat
              icon={Package}
              hint={t('reseller.stats.pieces.hint')}
              info={t('reseller.stats.pieces.info')}
              value={f.number(piecesInStock)}
              isLoading={inventory.isLoading}
            />
            <KpiStat
              icon={Boxes}
              hint={t('reseller.stats.models.hint')}
              info={t('reseller.stats.models.info')}
              value={f.number(inventory.data?.length)}
              isLoading={inventory.isLoading}
            />
            <KpiStat
              icon={Undo2}
              hint={t('reseller.stats.returns.hint')}
              info={t('reseller.stats.returns.info')}
              value={f.currency(returns.data?.totalValue)}
              isLoading={returns.isLoading}
              className="col-span-2 sm:col-span-1"
            />
          </>
        }
      >
        <KpiChart
          icon={Wallet}
          title={t('reseller.revenue.title')}
          description={t(`reseller.revenue.description.${timeframe}`)}
          info={t('reseller.revenue.info')}
          value={f.currency(revenue)}
          hint={revenueTrend?.hint}
          trend={revenueTrend?.trend}
          data={revenueSeries}
          formatValue={f.currency}
          isLoading={sales.isLoading}
          className={chartClassName}
        />
        <KpiChart
          icon={Gem}
          title={t('reseller.pieces.title')}
          description={t(`reseller.pieces.description.${timeframe}`)}
          info={t('reseller.pieces.info')}
          value={f.number(pieces)}
          hint={piecesTrend?.hint}
          trend={piecesTrend?.trend}
          data={piecesSeries}
          variant="bar"
          formatValue={(v) => t('units.pieces', { count: v })}
          isLoading={sales.isLoading}
          className={chartClassName}
        />
        <DashboardList
          icon={Receipt}
          title={t('reseller.recentSales.title')}
          description={t('reseller.recentSales.description')}
          info={t('reseller.recentSales.info')}
          items={recentSales}
          isLoading={sales.isLoading}
          onSeeMore={() => router.push('/my-space/sales')}
        />
        <DashboardList
          icon={Trophy}
          title={t('reseller.topProducts.title')}
          description={t('reseller.topProducts.description')}
          info={t('reseller.topProducts.info')}
          items={topItems}
          isLoading={topProducts.isLoading}
          onSeeMore={() => router.push('/my-space/sales')}
        />
        <DashboardList
          icon={Hourglass}
          title={t('reseller.longest.title')}
          description={t('reseller.longest.description')}
          info={t('reseller.longest.info')}
          items={longestItems}
          isLoading={longest.isLoading}
          onSeeMore={() => router.push('/my-space/inventory')}
        />
        <DashboardList
          icon={Boxes}
          title={t('reseller.stock.title')}
          description={t('reseller.stock.description')}
          info={t('reseller.stock.info')}
          items={stockItems}
          isLoading={inventory.isLoading}
          onSeeMore={() => router.push('/my-space/inventory')}
        />
      </DashboardLayout>
    </>
  )
}
