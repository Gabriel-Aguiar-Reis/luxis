import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { format, parseISO } from 'date-fns'
import { enUS, ptBR } from 'date-fns/locale'
import { useLocale, useTranslations } from 'next-intl'
import { GetOneBatchResponse } from '@/hooks/use-batches'

export function BatchDeleteDialog({
  isOpen,
  onClose,
  onDelete,
  batch
}: {
  isOpen: boolean
  onClose: () => void
  onDelete: (id: string) => void
  batch: GetOneBatchResponse | null
}) {
  const t = useTranslations('Confirm')
  const locale = useLocale()

  const handleDelete = () => {
    if (batch) {
      onDelete(batch.id)
      onClose()
    }
  }

  if (!batch) return null

  const formatDate = (dateString: string) => {
    try {
      return format(parseISO(dateString), 'P', {
        locale: locale === 'en' ? enUS : ptBR
      })
    } catch (_error) {
      return dateString
    }
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={onClose}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>{t('deleteBatchTitle')}</AlertDialogTitle>
          <AlertDialogDescription className="space-y-2">
            <span className="block">
              {t('deleteBatchDescription', {
                date: formatDate(batch.arrivalDate)
              })}
            </span>
            <span className="block font-medium">{t('deleteBatchEffect')}</span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="secondary" className="min-h-11" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            variant="destructive"
            className="min-h-11"
            onClick={handleDelete}
          >
            {t('delete')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
