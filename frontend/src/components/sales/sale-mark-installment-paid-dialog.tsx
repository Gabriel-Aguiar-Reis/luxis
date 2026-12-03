import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FieldLabel } from '@/components/ui/field'
import { GetOneSaleResponse, MarkInstallmentPaidDto } from '@/hooks/use-sales'
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'

function clampInstallments(value: number, sale: GetOneSaleResponse) {
  const remaining = sale.numberInstallments.value - sale.installmentsPaid.value
  if (!Number.isFinite(value)) return 1
  return Math.min(Math.max(1, Math.trunc(value)), Math.max(1, remaining))
}

export function SaleMarkInstallmentPaidDialog({
  isOpen,
  onClose,
  onSave,
  sale
}: {
  isOpen: boolean
  onClose: () => void
  onSave: (id: string, dto: MarkInstallmentPaidDto) => Promise<unknown> | void
  sale: GetOneSaleResponse | null
}) {
  const t = useTranslations('SaleDialogs')
  const [installmentNumber, setInstallmentNumber] = useState<number>(1)

  const [isSaving, setIsSaving] = useState(false)

  const handleSave = async () => {
    if (!sale || isSaving) return
    setIsSaving(true)
    try {
      await onSave(sale.id, {
        installmentNumber: clampInstallments(installmentNumber, sale)
      })
      onClose()
    } catch {
      // o hook de mutação já mostra o erro; mantém o diálogo aberto
    } finally {
      setIsSaving(false)
    }
  }

  useEffect(() => {
    // Define o número de parcelas restantes como padrão
    if (sale) {
      const remaining =
        sale.numberInstallments.value - sale.installmentsPaid.value
      setInstallmentNumber(remaining)
    }
  }, [sale])

  if (!sale) return null

  const alreadyPaid = sale.installmentsPaid.value
  const totalInstallments = sale.numberInstallments.value
  const remaining = totalInstallments - alreadyPaid

  return (
    <AlertDialog open={isOpen} onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('markInstallmentTitle')}</AlertDialogTitle>
          <AlertDialogDescription className="space-y-4">
            {t.rich('installmentsPaidSummary', {
              paid: alreadyPaid,
              total: totalInstallments,
              strong: (chunks) => <strong>{chunks}</strong>
            })}
            <br />
            {t.rich('remainingSummary', {
              remaining,
              strong: (chunks) => <strong>{chunks}</strong>
            })}
          </AlertDialogDescription>

          <div>
            <FieldLabel className="mb-2">{t('howManyInstallments')}</FieldLabel>
            <Input
              type="number"
              inputMode="numeric"
              value={installmentNumber}
              min={1}
              max={remaining}
              onChange={(e) =>
                setInstallmentNumber(
                  clampInstallments(Number(e.target.value), sale)
                )
              }
            />
            <p className="text-muted-foreground mt-2 text-xs">
              {t('installmentProjection', {
                count: installmentNumber,
                totalPaid: alreadyPaid + installmentNumber,
                total: totalInstallments
              })}
            </p>
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="default" onClick={handleSave} loading={isSaving}>
            {t('confirmPayment')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
