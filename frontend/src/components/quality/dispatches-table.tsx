'use client'

import { useTranslations } from 'next-intl'
import type { SupplierDispatchDto } from '@/api/model'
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

/** Remessas aos fornecedores, com quantas peças já foram conferidas e quantas pendem. */
export function DispatchesTable({
  dispatches,
  onOpen
}: {
  dispatches: SupplierDispatchDto[]
  onOpen: (dispatch: SupplierDispatchDto) => void
}) {
  const t = useTranslations('QualityDispatch')
  const f = useFormatters()

  if (dispatches.length === 0) {
    return <EmptyState title={t('empty')} description={t('emptyHint')} />
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('columns.supplier')}</TableHead>
          <TableHead>{t('columns.status')}</TableHead>
          <TableHead className="text-right">{t('columns.items')}</TableHead>
          <TableHead className="text-right">{t('columns.returned')}</TableHead>
          <TableHead className="text-right">{t('columns.pending')}</TableHead>
          <TableHead>{t('columns.created')}</TableHead>
          <TableHead>{t('columns.sent')}</TableHead>
          <TableHead>
            <span className="sr-only">{t('view')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {dispatches.map((dispatch) => (
          <TableRow key={dispatch.id}>
            <TableCell className="font-medium">
              {dispatch.supplierName}
            </TableCell>
            <TableCell>
              <Badge
                variant={dispatch.status === 'SENT' ? 'secondary' : 'outline'}
              >
                {t(`statuses.${dispatch.status}`)}
              </Badge>
            </TableCell>
            <TableCell className="text-right tabular">
              {dispatch.itemCount}
            </TableCell>
            <TableCell className="text-right tabular">
              {dispatch.returnedCount}
            </TableCell>
            <TableCell className="text-right tabular">
              {dispatch.pendingCount}
            </TableCell>
            <TableCell className="text-muted-foreground">
              {f.date(dispatch.createdAt)}
            </TableCell>
            <TableCell className="text-muted-foreground">
              {f.date(dispatch.sentAt)}
            </TableCell>
            <TableCell className="text-right">
              <Button
                size="sm"
                variant="outline"
                onClick={() => onOpen(dispatch)}
              >
                {t('view')}
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
