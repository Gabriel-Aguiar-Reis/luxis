'use client'

import { useTranslations } from 'next-intl'
import type { SupplierQualityDto } from '@/api/model'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { useFormatters } from '@/lib/use-formatters'

/** Visão por fornecedor: pendências, desfechos, demora média e custo. */
export function SupplierSummary({
  suppliers,
  showCosts
}: {
  suppliers: SupplierQualityDto[]
  showCosts: boolean
}) {
  const t = useTranslations('QualitySuppliers')
  const f = useFormatters()

  if (suppliers.length === 0) {
    return <EmptyState title={t('empty')} description={t('emptyHint')} />
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('supplier')}</TableHead>
          <TableHead className="text-right">{t('occurrences')}</TableHead>
          <TableHead className="text-right">{t('open')}</TableHead>
          <TableHead className="text-right">{t('overdue')}</TableHead>
          <TableHead className="text-right">{t('rebathed')}</TableHead>
          <TableHead className="text-right">{t('exchanged')}</TableHead>
          <TableHead className="text-right">{t('refunded')}</TableHead>
          <TableHead className="text-right">{t('lost')}</TableHead>
          <TableHead className="text-right">{t('avgDays')}</TableHead>
          {showCosts && (
            <TableHead className="text-right">{t('totalCost')}</TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {suppliers.map((row) => (
          <TableRow key={row.supplierId}>
            <TableCell className="font-medium">{row.supplierName}</TableCell>
            <TableCell className="text-right tabular">
              {row.occurrences}
            </TableCell>
            <TableCell className="text-right tabular">
              {row.openCount}
            </TableCell>
            <TableCell className="text-right tabular">
              {row.overdueCount > 0 ? (
                <Badge variant="destructive">{row.overdueCount}</Badge>
              ) : (
                0
              )}
            </TableCell>
            <TableCell className="text-right tabular">
              {row.rebathedCount}
            </TableCell>
            <TableCell className="text-right tabular">
              {row.exchangedCount}
            </TableCell>
            <TableCell className="text-right tabular">
              {row.refundedCount}
            </TableCell>
            <TableCell className="text-right tabular">
              {row.lostCount}
            </TableCell>
            <TableCell className="text-right tabular">
              {row.averageDaysToResolve == null
                ? t('noAverage')
                : t('days', {
                    count: Math.round(row.averageDaysToResolve * 10) / 10
                  })}
            </TableCell>
            {showCosts && (
              <TableCell className="text-right font-medium tabular">
                {f.currency(row.totalCost)}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
