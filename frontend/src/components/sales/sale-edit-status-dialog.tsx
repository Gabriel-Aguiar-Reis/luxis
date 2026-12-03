import React, { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { SaleStatus } from '@/lib/api-types'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger
} from '@/components/ui/select'
import { SelectValue } from '@radix-ui/react-select'
import { GetOneSaleResponse, UpdateSaleStatusDto } from '@/hooks/use-sales'
import { useTranslations } from 'next-intl'

const ALLOWED_TRANSITIONS: Partial<Record<SaleStatus, SaleStatus[]>> = {
  PENDING: ['CANCELLED'],
  CONFIRMED: ['INSTALLMENTS_PENDING', 'CANCELLED'],
  INSTALLMENTS_PENDING: ['INSTALLMENTS_OVERDUE', 'CANCELLED'],
  INSTALLMENTS_OVERDUE: ['INSTALLMENTS_PENDING', 'CANCELLED'],
  INSTALLMENTS_PAID: ['CANCELLED'],
  CANCELLED: []
}

interface SaleEditStatusDialogProps {
  isOpen: boolean
  onClose: () => void
  onSave: (id: string, dto: UpdateSaleStatusDto) => void
  sale: GetOneSaleResponse | null
}

export function SaleEditStatusDialog({
  isOpen,
  onClose,
  onSave,
  sale
}: SaleEditStatusDialogProps) {
  const t = useTranslations('SaleDialogs')
  const tConfirmation = useTranslations('SaleConfirmation')
  const [status, setStatus] = useState<SaleStatus | ''>(sale?.status || '')

  const allStatusOptions: {
    value: SaleStatus
    label: string
    className: string
  }[] = [
    {
      value: 'CANCELLED',
      label: tConfirmation('statuses.CANCELLED'),
      className: 'text-[var(--badge-text-6)]'
    },
    {
      value: 'PENDING',
      label: tConfirmation('statuses.PENDING'),
      className: 'text-[var(--badge-text-5)]'
    },
    {
      value: 'CONFIRMED',
      label: tConfirmation('statuses.CONFIRMED'),
      className: 'text-[var(--badge-text-2)]'
    },
    {
      value: 'INSTALLMENTS_OVERDUE',
      label: tConfirmation('statuses.INSTALLMENTS_OVERDUE'),
      className: 'text-[var(--badge-text-3)]'
    },
    {
      value: 'INSTALLMENTS_PENDING',
      label: tConfirmation('statuses.INSTALLMENTS_PENDING'),
      className: 'text-[var(--badge-text-4)]'
    },
    {
      value: 'INSTALLMENTS_PAID',
      label: tConfirmation('statuses.INSTALLMENTS_PAID'),
      className: 'text-[var(--badge-text-1)]'
    }
  ]

  React.useEffect(() => {
    setStatus(sale?.status || '')
  }, [sale])

  if (!sale) return null

  // Espelha o backend: confirmar e quitar têm fluxos próprios; daqui só se
  // cancela ou se alterna entre parcelas pendentes/atrasadas.
  const allowed = ALLOWED_TRANSITIONS[sale.status as SaleStatus] ?? []
  const statusOptions = allStatusOptions.filter(
    (opt) => opt.value === sale.status || allowed.includes(opt.value)
  )
  const isCancelling = status === 'CANCELLED' && sale.status !== 'CANCELLED'

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('editStatusTitle')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-muted-foreground text-sm">
            {allowed.length === 0 ? t('noStatusOptions') : t('statusHint')}
          </p>
          <Select
            value={status}
            onValueChange={(v) => setStatus(v as SaleStatus)}
          >
            <SelectTrigger>
              <SelectValue placeholder={t('selectStatus')} />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {statusOptions.map((opt) => (
                  <SelectItem
                    key={opt.value}
                    value={opt.value}
                    className={opt.className}
                  >
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {isCancelling && (
            <p
              role="alert"
              className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
            >
              {sale.status === 'PENDING'
                ? t('cancelEffectPending')
                : t('cancelEffectConfirmed')}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            onClick={() => {
              if (status) onSave(sale.id, { status })
              onClose()
            }}
            disabled={!status || status === sale.status}
          >
            {t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
