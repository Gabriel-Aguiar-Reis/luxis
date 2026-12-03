'use client'

import { useTranslations } from 'next-intl'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'

type StatusChangeConfirmDialogProps = {
  open: boolean
  /** Título, ex.: "Marcar romaneio como Entregue?" */
  title: string
  /** Texto do efeito no estoque (Confirm.effects.*). */
  effect: string
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Confirmação antes de mudar o status de romaneio, devolução ou transferência,
 * explicando o efeito no estoque.
 */
export function StatusChangeConfirmDialog({
  open,
  title,
  effect,
  onConfirm,
  onCancel
}: StatusChangeConfirmDialogProps) {
  const t = useTranslations('Confirm')

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription className="space-y-2">
            <span className="text-foreground block text-xs font-semibold">
              {t('statusEffectTitle')}
            </span>
            <span className="block">{effect}</span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={onCancel}
          >
            {t('back')}
          </Button>
          <Button type="button" className="min-h-11" onClick={onConfirm}>
            {t('confirm')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
