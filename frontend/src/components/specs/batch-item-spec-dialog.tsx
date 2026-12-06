'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import type { BatchItemSpecDto, UpsertBatchItemSpecDto } from '@/api/model'
import { QualityConfirmDialog } from '@/components/quality/confirm-dialog'
import { MetalField, NumberField } from '@/components/specs/spec-ui'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  type ItemSpecForm,
  agreedChanged,
  itemFormFrom,
  validateItemSpec
} from '@/lib/specs'

type Errors = Extract<
  ReturnType<typeof validateItemSpec>,
  { ok: false }
>['errors']

/**
 * Registra a conferência de um item do lote: o combinado (cópia do lote) e o
 * que veio (peso médio pesado, milésimos e metal do laudo, referência).
 */
export function BatchItemSpecDialog({
  item,
  supplierName,
  busy,
  onClose,
  onSubmit
}: {
  item: BatchItemSpecDto | null
  supplierName?: string
  busy?: boolean
  onClose: () => void
  /** Rejeitar a promessa mantém o diálogo aberto com o que foi digitado; só o sucesso fecha. */
  onSubmit: (dto: UpsertBatchItemSpecDto) => Promise<unknown> | void
}) {
  if (!item) return null
  return (
    <ItemSpecBody
      key={item.modelId}
      item={item}
      supplierName={supplierName}
      busy={busy}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  )
}

function ItemSpecBody({
  item,
  supplierName,
  busy,
  onClose,
  onSubmit
}: {
  item: BatchItemSpecDto
  supplierName?: string
  busy?: boolean
  onClose: () => void
  onSubmit: (dto: UpsertBatchItemSpecDto) => Promise<unknown> | void
}) {
  const t = useTranslations('Specs.itemDialog')
  const [form, setForm] = useState<ItemSpecForm>(() => itemFormFrom(item))
  const [errors, setErrors] = useState<Errors>({})
  const [pending, setPending] = useState<UpsertBatchItemSpecDto | null>(null)
  const set = <K extends keyof ItemSpecForm>(key: K, value: ItemSpecForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const send = async (dto: UpsertBatchItemSpecDto) => {
    try {
      await onSubmit(dto)
      onClose()
    } catch {
      // O aviso de erro já saiu no toast do hook; o diálogo fica como está.
    }
  }

  const submit = async () => {
    const result = validateItemSpec(form)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    // Item já conferido: mexer no combinado do lote (a cópia) pede confirmação.
    if (item.conferredAt && agreedChanged(form, item)) {
      setPending(result.dto)
      return
    }
    await send(result.dto)
  }

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('title', { model: item.modelName })}</DialogTitle>
            <DialogDescription>
              {t('description', { supplier: supplierName ?? '—' })}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <fieldset className="space-y-3">
              <legend className="text-muted-foreground mb-1 text-[10px] font-semibold tracking-wider uppercase">
                {t('agreedSection')}
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <NumberField
                  id="item-agreed-weight"
                  label={t('agreedWeight')}
                  value={form.agreedWeight}
                  error={errors.agreedWeight}
                  placeholder={t('weightPlaceholder')}
                  onChange={(value) => set('agreedWeight', value)}
                />
                <NumberField
                  id="item-agreed-plating"
                  label={t('agreedPlating')}
                  value={form.agreedPlating}
                  error={errors.agreedPlating}
                  placeholder={t('platingPlaceholder')}
                  onChange={(value) => set('agreedPlating', value)}
                />
                <MetalField
                  id="item-agreed-metal"
                  label={t('agreedMetal')}
                  value={form.agreedMetal}
                  onChange={(value) => set('agreedMetal', value)}
                />
                <NumberField
                  id="item-tolerance"
                  label={t('tolerance')}
                  value={form.tolerance}
                  error={errors.tolerance}
                  onChange={(value) => set('tolerance', value)}
                />
              </div>
            </fieldset>

            <fieldset className="space-y-3">
              <legend className="text-muted-foreground mb-1 text-[10px] font-semibold tracking-wider uppercase">
                {t('cameSection')}
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <NumberField
                  id="item-measured-weight"
                  label={t('measuredWeight')}
                  value={form.measuredWeight}
                  error={errors.measuredWeight}
                  placeholder={t('weightPlaceholder')}
                  onChange={(value) => set('measuredWeight', value)}
                />
                <NumberField
                  id="item-declared-plating"
                  label={t('declaredPlating')}
                  value={form.declaredPlating}
                  error={errors.declaredPlating}
                  placeholder={t('platingPlaceholder')}
                  onChange={(value) => set('declaredPlating', value)}
                />
                <MetalField
                  id="item-declared-metal"
                  label={t('declaredMetal')}
                  value={form.declaredMetal}
                  onChange={(value) => set('declaredMetal', value)}
                />
                <div className="space-y-1.5">
                  <Label htmlFor="item-report-ref">{t('reportRef')}</Label>
                  <Input
                    id="item-report-ref"
                    value={form.reportRef}
                    maxLength={120}
                    placeholder={t('reportRefPlaceholder')}
                    onChange={(event) => set('reportRef', event.target.value)}
                  />
                </div>
              </div>
            </fieldset>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button type="button" disabled={busy} onClick={submit}>
              {t('save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <QualityConfirmDialog
        open={!!pending}
        title={t('confirmTitle')}
        description={t('confirmDescription')}
        backLabel={t('back')}
        confirmLabel={t('confirm')}
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          const dto = pending
          setPending(null)
          if (dto) void send(dto)
        }}
      />
    </>
  )
}
