import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { GetAllOwnershipTransferReturn } from '@/lib/api-types'
import { useTranslations } from 'next-intl'
import { piecesSummary } from '@/components/transfers/product-label'

export function TransferDeleteDialog({
  isOpen,
  onClose,
  onDelete,
  transfer
}: {
  isOpen: boolean
  onClose: () => void
  onDelete: (id: string) => void
  transfer: GetAllOwnershipTransferReturn[0] | null
}) {
  const t = useTranslations('TransfersTable')

  const handleDelete = () => {
    if (transfer) {
      onDelete(transfer.id)
      onClose()
    }
  }

  if (!transfer) return null

  return (
    <AlertDialog open={isOpen} onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('deleteTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('deleteWarning')}
            <br />
            <br />
            {t('deleteQuestion', {
              count: transfer.products.length,
              label: piecesSummary(transfer.products, t('pieceRemoved')).label,
              from: transfer.fromResellerName ?? '',
              to: transfer.toResellerName ?? ''
            })}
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
            {t('delete2')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
