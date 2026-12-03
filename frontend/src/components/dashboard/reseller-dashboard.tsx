'use client'

import { useState, useEffect } from 'react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { KpiCarousel } from '@/components/dashboard/kpi-carousel'
import { TopSellingProductsTable } from '@/components/dashboard/top-selling-products-table'
import { LongestInventoryProductsTable } from '@/components/dashboard/longest-inventory-products-table'
import {
  useMonthlySales,
  useAverageTicket,
  useCurrentInventory,
  useReturnCount
} from '@/hooks/use-kpis'
import { Skeleton } from '@/components/ui/skeleton'
import dynamic from 'next/dynamic'
import { ListSkeleton } from '@/components/ui/list-skeleton'
import { useLocale, useTranslations } from 'next-intl'
import {
  DollarSign,
  Package,
  ShoppingBag,
  TrendingUp,
  Undo2
} from 'lucide-react'
import {
  startOfWeek,
  startOfMonth,
  startOfYear,
  endOfWeek,
  endOfMonth,
  endOfYear
} from 'date-fns'

const ResellerSalesChart = dynamic(
  () =>
    import('@/components/dashboard/reseller-sales-chart').then(
      (mod) => mod.ResellerSalesChart
    ),
  {
    ssr: false,
    loading: () => (
      <Skeleton className="h-[250px] w-full sm:h-[300px] md:h-[350px]" />
    )
  }
)

export function ResellerDashboard() {
  const t = useTranslations('ResellerDashboard')
  const locale = useLocale()
  const [timeframe, setTimeframe] = useState('month')
  const [dateRange, setDateRange] = useState<{ start: Date; end: Date }>(() => {
    const now = new Date()
    return {
      start: startOfMonth(now),
      end: endOfMonth(now)
    }
  })

  useEffect(() => {
    const now = new Date()
    let start: Date, end: Date
    switch (timeframe) {
      case 'week':
        start = startOfWeek(now, { weekStartsOn: 1 })
        end = endOfWeek(now, { weekStartsOn: 1 })
        break
      case 'year':
        start = startOfYear(now)
        end = endOfYear(now)
        break
      default:
        start = startOfMonth(now)
        end = endOfMonth(now)
        break
    }

    setDateRange({ start, end })
  }, [timeframe])

  const monthlySalesKpi = useMonthlySales({
    start: dateRange.start.toISOString(),
    end: dateRange.end.toISOString()
  })

  const averageTicketKpi = useAverageTicket({
    start: dateRange.start.toISOString(),
    end: dateRange.end.toISOString()
  })

  const inventoryKpi = useCurrentInventory()

  const returnsKpi = useReturnCount({
    start: dateRange.start.toISOString(),
    end: dateRange.end.toISOString()
  })

  const isLoading =
    monthlySalesKpi.isLoading ||
    averageTicketKpi.isLoading ||
    inventoryKpi.isLoading ||
    returnsKpi.isLoading

  const totalSalesInPeriod =
    Array.isArray(monthlySalesKpi.data) && monthlySalesKpi.data.length > 0
      ? monthlySalesKpi.data.reduce(
          (acc: number, item: any) => acc + (item.countSales || 0),
          0
        )
      : 0

  const totalProductsInStock =
    Array.isArray(inventoryKpi.data) && inventoryKpi.data.length > 0
      ? inventoryKpi.data.reduce(
          (acc: number, item: any) => acc + (item.quantity || 0),
          0
        )
      : 0

  return (
    <div className="flex-1 space-y-4 pb-6 md:space-y-6">
      <div className="flex flex-col gap-3 px-4 pt-4 sm:gap-4 sm:px-6 sm:pt-6 md:flex-row md:items-center md:justify-between">
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl md:text-3xl">
          {t('title')}
        </h2>
        <Tabs
          defaultValue="month"
          value={timeframe}
          onValueChange={setTimeframe}
          className="w-full md:w-auto"
        >
          <TabsList className="grid w-full grid-cols-3 md:w-auto">
            <TabsTrigger value="week" className="text-xs sm:text-sm">
              {t('week')}
            </TabsTrigger>
            <TabsTrigger value="month" className="text-xs sm:text-sm">
              {t('month')}
            </TabsTrigger>
            <TabsTrigger value="year" className="text-xs sm:text-sm">
              {t('year')}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="w-full overflow-hidden px-2 sm:px-4 md:px-6">
        <KpiCarousel
          type="vendas"
          isLoading={isLoading}
          kpis={[
            {
              title: t('salesInPeriod'),
              value: totalSalesInPeriod,
              icon: ShoppingBag,
              description: t('salesInPeriodDesc')
            },
            {
              title: t('averageTicket'),
              value: averageTicketKpi.data ?? 0,
              icon: DollarSign,
              description: t('averageTicketDesc'),
              prefix: 'R$ ',
              valueFormatter: (v: number) =>
                v.toLocaleString(locale === 'en' ? 'en-US' : 'pt-BR', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2
                })
            },
            {
              title: t('stockProducts'),
              value: totalProductsInStock,
              icon: Package,
              description: t('stockProductsDesc')
            },
            {
              title: t('returnsInPeriod'),
              value: returnsKpi.data ?? 0,
              icon: Undo2,
              description: t('returnsInPeriodDesc')
            }
          ]}
        />
      </div>

      <div className="grid gap-4 px-4 sm:px-6 md:grid-cols-2 lg:grid-cols-7">
        <Card className="overflow-hidden md:col-span-2 lg:col-span-4">
          <CardHeader className="pb-3 sm:pb-6">
            <CardTitle className="text-base sm:text-lg md:text-xl">
              {t('salesEvolution')}
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              {t('salesEvolutionDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-2 pb-4 sm:px-6 sm:pb-6">
            {monthlySalesKpi.isLoading ? (
              <Skeleton className="h-[250px] w-full sm:h-[300px] md:h-[350px]" />
            ) : (
              <ResellerSalesChart
                data={monthlySalesKpi.data as any[]}
                timeframe={timeframe as 'week' | 'month' | 'year'}
              />
            )}
          </CardContent>
        </Card>
        <Card className="overflow-hidden md:col-span-2 lg:col-span-3">
          <CardHeader className="pb-3 sm:pb-6">
            <CardTitle className="text-base sm:text-lg md:text-xl">
              {t('topProducts')}
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              {t('topProductsDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            {isLoading ? (
              <ListSkeleton rows={3} />
            ) : (
              <TopSellingProductsTable
                start={dateRange.start.toISOString()}
                end={dateRange.end.toISOString()}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 px-4 sm:px-6 md:grid-cols-2 lg:grid-cols-7">
        <Card className="overflow-hidden md:col-span-2 lg:col-span-4">
          <CardHeader className="pb-3 sm:pb-6">
            <CardTitle className="text-base sm:text-lg md:text-xl">
              {t('stockTitle')}
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              {t('stockDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            {isLoading || inventoryKpi.isLoading ? (
              <ListSkeleton rows={3} />
            ) : (
              <LongestInventoryProductsTable />
            )}
          </CardContent>
        </Card>
        <Card className="overflow-hidden md:col-span-2 lg:col-span-3">
          <CardHeader className="pb-3 sm:pb-6">
            <CardTitle className="text-base sm:text-lg md:text-xl">
              {t('insightsTitle')}
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              {t('insightsDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <div className="space-y-3 sm:space-y-4">
              <div className="flex items-start gap-2 sm:gap-3">
                <div className="bg-primary/10 mt-0.5 shrink-0 rounded-full p-1.5 sm:p-2">
                  <TrendingUp className="text-primary h-3 w-3 sm:h-4 sm:w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium sm:text-sm md:text-base">
                    {t('insight1Title')}
                  </p>
                  <p className="text-muted-foreground text-xs sm:text-sm">
                    {t('insight1Desc')}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2 sm:gap-3">
                <div className="bg-primary/10 mt-0.5 shrink-0 rounded-full p-1.5 sm:p-2">
                  <ShoppingBag className="text-primary h-3 w-3 sm:h-4 sm:w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium sm:text-sm md:text-base">
                    {t('insight2Title')}
                  </p>
                  <p className="text-muted-foreground text-xs sm:text-sm">
                    {t('insight2Desc')}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2 sm:gap-3">
                <div className="bg-primary/10 mt-0.5 shrink-0 rounded-full p-1.5 sm:p-2">
                  <Package className="text-primary h-3 w-3 sm:h-4 sm:w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium sm:text-sm md:text-base">
                    {t('insight3Title')}
                  </p>
                  <p className="text-muted-foreground text-xs sm:text-sm">
                    {t('insight3Desc')}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
