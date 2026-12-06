'use client'

import { useTranslations } from 'next-intl'
import type { QualityOccurrenceDto } from '@/api/model'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
import { formatDaysAtSupplier, isOverdue, pieceTotalCost } from '@/lib/quality'

/**
 * Lista de ocorrências. `showCosts` é a permissão de ver custo; sem ela nenhum
 * valor em reais é desenhado (a API de revendedora nem chega aqui).
 */
export function OccurrencesTable({
  occurrences,
  showCosts,
  onCancel,
  onDiscard
}: {
  occurrences: QualityOccurrenceDto[]
  showCosts: boolean
  onCancel?: (occurrence: QualityOccurrenceDto) => void
  onDiscard?: (occurrence: QualityOccurrenceDto) => void
}) {
  const t = useTranslations('QualityOccurrences')
  const f = useFormatters()
  const hasActions = !!(onCancel || onDiscard)

  if (occurrences.length === 0) {
    return <EmptyState title={t('empty')} description={t('emptyHint')} />
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('serial')}</TableHead>
          <TableHead>{t('supplier')}</TableHead>
          <TableHead>{t('reason')}</TableHead>
          <TableHead>{t('status')}</TableHead>
          <TableHead>{t('daysColumn')}</TableHead>
          {showCosts && (
            <TableHead className="text-right">{t('cost')}</TableHead>
          )}
          <TableHead>{t('opened')}</TableHead>
          {hasActions && (
            <TableHead>
              <span className="sr-only">{t('actions')}</span>
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {occurrences.map((occ) => {
          const isOpen = occ.status === 'OPEN'
          const days = formatDaysAtSupplier(occ.daysAtSupplier)
          const canAct = isOpen && occ.daysAtSupplier == null
          return (
            <TableRow key={occ.id}>
              <TableCell>
                <div className="font-medium tabular">{occ.serialNumber}</div>
                <div className="text-muted-foreground text-xs">
                  {occ.modelName}
                </div>
              </TableCell>
              <TableCell>{occ.supplierName}</TableCell>
              <TableCell>
                <div>{t(`reasons.${occ.reason}`)}</div>
                {occ.reasonNote && (
                  <div className="text-muted-foreground max-w-56 truncate text-xs">
                    {t('reasonNote', { note: occ.reasonNote })}
                  </div>
                )}
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={isOpen ? 'secondary' : 'outline'}>
                    {t(`statuses.${occ.status}`)}
                  </Badge>
                  {occ.outcome && (
                    <span className="text-muted-foreground text-xs">
                      {t(`outcomes.${occ.outcome}`)}
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell>
                {occ.status === 'CANCELLED' ? (
                  '—'
                ) : occ.daysAtSupplier == null && !isOpen ? (
                  '—'
                ) : (
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="tabular">
                      {t(days.key, { count: days.count })}
                    </span>
                    {isOpen && isOverdue(occ.daysAtSupplier) && (
                      <Badge variant="destructive">{t('overdue')}</Badge>
                    )}
                  </span>
                )}
              </TableCell>
              {showCosts && (
                <TableCell className="text-right tabular">
                  {f.currency(pieceTotalCost(occ.unitCost, occ.supplierCost))}
                </TableCell>
              )}
              <TableCell className="text-muted-foreground">
                {f.date(occ.openedAt)}
              </TableCell>
              {hasActions && (
                <TableCell>
                  {canAct && (
                    <div className="flex justify-end gap-1">
                      {onCancel && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onCancel(occ)}
                        >
                          {t('cancelAction')}
                        </Button>
                      )}
                      {onDiscard && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onDiscard(occ)}
                        >
                          {t('discardAction')}
                        </Button>
                      )}
                    </div>
                  )}
                </TableCell>
              )}
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
