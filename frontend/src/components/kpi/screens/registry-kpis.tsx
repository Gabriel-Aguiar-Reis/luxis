'use client'

import { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import {
  Boxes,
  Building2,
  Contact,
  Factory,
  Gem,
  Heart,
  PackageX,
  Repeat,
  ShieldCheck,
  Tag,
  Tags,
  UserCheck,
  UserPlus,
  UserX,
  Wallet
} from 'lucide-react'
import { KpiChart, KpiList, KpiStat } from '@/components/kpi/kpi'
import { KpiStrip } from '@/components/kpi/kpi-strip'
import { useKpiFormat, useNow } from '@/components/kpi/use-kpi-format'
import { useBatchesSummary } from '@/hooks/use-batches'
import { useGetCategories } from '@/hooks/use-categories'
import { useCustomersPage } from '@/hooks/use-customers'
import { useGetModels } from '@/hooks/use-product-models'
import { useProductsSummary } from '@/hooks/use-products'
import { useCustomerPurchaseFacts, useSalesSummary } from '@/hooks/use-sales'
import { useGetSuppliers } from '@/hooks/use-suppliers'
import { useUserCounts } from '@/hooks/use-users'
import { modelsMetricsFromSummary, suppliersMetrics } from '@/lib/kpi/metrics'
import {
  customersMetricsFromFacts,
  revenueByResellerFromSummary
} from '@/lib/kpi/summary-metrics'

/** Usuárias: revendedoras ativas (com ranking do mês), pendentes, inativas e equipe. */
export function UsersKpis() {
  const t = useTranslations('PageKpis')
  const f = useKpiFormat()
  const now = useNow()
  const { data: m, isLoading } = useUserCounts()
  const sales = useSalesSummary()
  const ranking = useMemo(
    () =>
      revenueByResellerFromSummary(
        sales.data ?? { daily: [], byStatus: [], topOverdue: [] },
        now
      ),
    [sales.data, now]
  )

  return (
    <KpiStrip id="users">
      <KpiStat
        icon={UserCheck}
        hint={t('users.active.hint')}
        value={f.number(m.activeResellers)}
        sub={t('users.active.sub', { count: ranking.length })}
        isLoading={isLoading}
        detailsLabel={t('users.ranking.title')}
        details={
          <KpiList
            icon={UserCheck}
            title={t('users.ranking.title')}
            description={t('users.ranking.description')}
            info={t('users.ranking.info')}
            items={ranking.map((r) => ({
              id: r.id,
              label: r.label,
              hint: t('units.sales', { count: r.count }),
              value: f.currency(r.value)
            }))}
            isLoading={sales.isLoading}
          />
        }
      />
      <KpiStat
        icon={UserPlus}
        hint={t('users.pending.hint')}
        info={t('users.pending.info')}
        value={f.number(m.pending)}
        tone={m.pending > 0 ? 'alert' : 'default'}
        sub={t('users.pending.sub')}
        isLoading={isLoading}
      />
      <KpiStat
        icon={UserX}
        hint={t('users.disabled.hint')}
        info={t('users.disabled.info')}
        value={f.number(m.disabled)}
        isLoading={isLoading}
      />
      <KpiStat
        icon={ShieldCheck}
        hint={t('users.team.hint')}
        info={t('users.team.info')}
        value={f.number(m.team)}
        isLoading={isLoading}
      />
    </KpiStrip>
  )
}

/** Modelos: total, categorias, sem estoque (lista para repor) e preço médio. */
export function ModelsKpis() {
  const t = useTranslations('PageKpis')
  const f = useKpiFormat()
  const models = useGetModels()
  const summary = useProductsSummary()
  const categories = useGetCategories()
  const isLoading =
    models.isLoading || summary.isLoading || categories.isLoading
  const m = useMemo(
    () =>
      modelsMetricsFromSummary(
        models.data ?? [],
        summary.data ?? [],
        categories.data ?? []
      ),
    [models.data, summary.data, categories.data]
  )

  return (
    <KpiStrip id="models">
      <KpiStat
        icon={Gem}
        hint={t('models.total.hint')}
        info={t('models.total.info')}
        value={f.number(m.total)}
        isLoading={isLoading}
      />
      <KpiStat
        icon={Tags}
        hint={t('models.categories.hint')}
        info={t('models.categories.info')}
        value={f.number(m.categories)}
        isLoading={isLoading}
      />
      <KpiStat
        icon={PackageX}
        hint={t('models.outOfStock.hint')}
        value={f.number(m.outOfStock.length)}
        tone={m.outOfStock.some((o) => o.sold > 0) ? 'alert' : 'default'}
        sub={t('models.outOfStock.sub')}
        isLoading={isLoading}
        detailsLabel={t('models.outOfStock.title')}
        details={
          <KpiList
            icon={PackageX}
            title={t('models.outOfStock.title')}
            description={t('models.outOfStock.description')}
            info={t('models.outOfStock.info')}
            items={m.outOfStock.map((o) => ({
              id: o.id,
              label: o.label,
              hint: f.currency(o.price),
              value: t('models.outOfStock.sold', { count: o.sold })
            }))}
          />
        }
      />
      <KpiStat
        icon={Tag}
        hint={t('models.price.hint')}
        info={t('models.price.info')}
        value={f.currency(m.averagePrice)}
        isLoading={isLoading}
      />
    </KpiStrip>
  )
}

/** Fornecedores: total, ativos em 90 dias, total comprado (ranking) e peças. */
export function SuppliersKpis() {
  const t = useTranslations('PageKpis')
  const f = useKpiFormat()
  const now = useNow()
  const suppliers = useGetSuppliers()
  const batches = useBatchesSummary()
  const isLoading = suppliers.isLoading || batches.isLoading
  const m = useMemo(
    () => suppliersMetrics(suppliers.data ?? [], batches.data ?? [], now),
    [suppliers.data, batches.data, now]
  )

  return (
    <KpiStrip id="suppliers">
      <KpiStat
        icon={Factory}
        hint={t('suppliers.total.hint')}
        info={t('suppliers.total.info')}
        value={f.number(m.total)}
        isLoading={isLoading}
      />
      <KpiStat
        icon={Building2}
        hint={t('suppliers.active.hint')}
        info={t('suppliers.active.info', { days: 90 })}
        value={f.number(m.active)}
        sub={t('suppliers.active.sub', { days: 90 })}
        isLoading={isLoading}
      />
      <KpiStat
        icon={Wallet}
        hint={t('suppliers.purchased.hint')}
        value={f.currency(m.totalCost)}
        sub={t('units.batches', { count: batches.data?.length ?? 0 })}
        isLoading={isLoading}
        detailsLabel={t('suppliers.ranking.title')}
        details={
          <KpiList
            icon={Wallet}
            title={t('suppliers.ranking.title')}
            description={t('suppliers.ranking.description')}
            info={t('suppliers.ranking.info')}
            items={m.ranking.map((r) => ({
              id: r.id,
              label: r.label,
              hint: `${t('units.batches', { count: r.count })} · ${t('units.pieces', { count: r.pieces })}`,
              value: f.currency(r.value)
            }))}
          />
        }
      />
      <KpiStat
        icon={Boxes}
        hint={t('suppliers.pieces.hint')}
        info={t('suppliers.pieces.info')}
        value={f.number(m.totalPieces)}
        isLoading={isLoading}
      />
    </KpiStrip>
  )
}

const INACTIVE_DAYS = 60

/** Clientes: compradoras por mês, total, novas, recorrentes e sem compra há 60+ dias. */
export function CustomersKpis() {
  const t = useTranslations('PageKpis')
  const f = useKpiFormat()
  const now = useNow()
  const facts = useCustomerPurchaseFacts()
  // Total, quem nunca comprou e quem não compra há mais de INACTIVE_DAYS dias:
  // consultas paginadas no banco (só os que interessam, não a lista toda).
  const cutoff = useMemo(() => {
    const d = new Date(now)
    d.setDate(d.getDate() - INACTIVE_DAYS)
    return d.toISOString().slice(0, 10)
  }, [now])
  const everyone = useCustomersPage({ page: 1, limit: 1 })
  const never = useCustomersPage({
    page: 1,
    limit: 200,
    sort: 'name:asc',
    maxPurchases: 0
  })
  const lapsed = useCustomersPage({
    page: 1,
    limit: 200,
    sort: 'totalSpent:desc',
    lastPurchaseTo: cutoff
  })
  const isLoading =
    everyone.isLoading || never.isLoading || lapsed.isLoading || facts.isLoading
  const m = useMemo(
    () =>
      customersMetricsFromFacts(
        {
          total: everyone.data?.total ?? 0,
          inactive: [
            ...(lapsed.data?.items ?? []),
            ...(never.data?.items ?? [])
          ],
          inactiveTotal: (lapsed.data?.total ?? 0) + (never.data?.total ?? 0)
        },
        facts.data ?? { customers: [], recent: [] },
        now,
        INACTIVE_DAYS
      ),
    [everyone.data, never.data, lapsed.data, facts.data, now]
  )

  return (
    <KpiStrip
      id="customers"
      highlight={
        <KpiChart
          icon={Contact}
          title={t('customers.buyers.title')}
          description={t('customers.buyers.description')}
          info={t('customers.buyers.info')}
          value={f.number(m.buyersThisMonth)}
          hint={f.vsPrevious(m.buyersComparison)}
          trend={m.buyersComparison.trend}
          data={f.series(m.buyersSeries)}
          variant="bar"
          formatValue={(v) => t('units.customers', { count: v })}
          isLoading={isLoading}
        />
      }
    >
      <KpiStat
        icon={Contact}
        hint={t('customers.total.hint')}
        info={t('customers.total.info')}
        value={f.number(m.total)}
        isLoading={isLoading}
      />
      <KpiStat
        icon={UserPlus}
        hint={t('customers.new.hint')}
        info={t('customers.new.info')}
        value={f.number(m.newThisMonth)}
        sub={t('common.thisMonth')}
        isLoading={isLoading}
      />
      <KpiStat
        icon={Repeat}
        hint={t('customers.recurring.hint')}
        info={t('customers.recurring.info')}
        value={f.number(m.recurring)}
        sub={
          m.total > 0
            ? t('customers.recurring.sub', {
                pct: f.percent(m.recurring / m.total)
              })
            : undefined
        }
        isLoading={isLoading}
      />
      <KpiStat
        icon={Heart}
        hint={t('customers.inactive.hint', { days: INACTIVE_DAYS })}
        value={f.number(m.inactiveCount)}
        sub={t('customers.inactive.sub')}
        isLoading={isLoading}
        detailsLabel={t('customers.inactive.title')}
        details={
          <KpiList
            icon={Heart}
            title={t('customers.inactive.title')}
            description={t('customers.inactive.description', {
              days: INACTIVE_DAYS
            })}
            info={t('customers.inactive.info', { days: INACTIVE_DAYS })}
            items={m.inactive.map((c) => ({
              id: c.id,
              label: c.label,
              hint: c.lastPurchase
                ? t('customers.inactive.last', {
                    when: f.relative(c.lastPurchase)
                  })
                : t('customers.inactive.never'),
              value: f.currency(c.total)
            }))}
          />
        }
      />
    </KpiStrip>
  )
}
