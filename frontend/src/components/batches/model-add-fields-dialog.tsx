import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslations } from 'next-intl'
import { FormField, FormInput, FormRow, FormShell } from '@/components/form'
import { fieldHints, sanitizeDecimalInput } from '@/lib/form-guidance'

type ModelEntryValues = {
  quantity: number
  unitCost: string
  salePrice: string
}

type ModelAddFieldsProps = {
  open: boolean
  modelName: string
  initial?: Partial<ModelEntryValues>
  onAdd: (data: ModelEntryValues) => void
  onCancel: () => void
  isEdit?: boolean
}

function parseBRLToNumericString(value: string): string {
  // Se já está no formato 100.00, retorna como está
  if (/^\d+(\.\d{1,2})?$/.test(value)) {
    return Number(value).toFixed(2)
  }
  // Se está no formato brasileiro (com vírgula), converte
  let clean = value.replace(/[^\d,]/g, '')
  clean = clean.replace(',', '.')
  if (!clean) return '0.00'
  const num = Number(clean)
  return num.toFixed(2)
}

/** Quantidade e preços de um modelo no lote (janela curta). */
export function ModelAddFields({
  open,
  modelName,
  initial,
  onAdd,
  onCancel,
  isEdit
}: ModelAddFieldsProps) {
  const t = useTranslations('BatchCreateForm')
  const schema = z.object({
    quantity: z
      .number({ error: t('validation.quantity') })
      .int(t('validation.quantity'))
      .min(1, t('validation.quantity')),
    unitCost: z.string().trim().min(1, t('validation.unitCost')),
    salePrice: z.string().trim().min(1, t('validation.salePrice'))
  })

  const form = useForm<ModelEntryValues>({
    resolver: zodResolver(schema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      quantity: initial?.quantity || 1,
      unitCost: initial?.unitCost || '',
      salePrice: initial?.salePrice || ''
    }
  })
  const { reset } = form

  // Cada abertura começa dos valores do item (edição) ou do zero.
  useEffect(() => {
    if (open) {
      reset({
        quantity: initial?.quantity || 1,
        unitCost: initial?.unitCost || '',
        salePrice: initial?.salePrice || ''
      })
    }
  }, [open, initial?.quantity, initial?.unitCost, initial?.salePrice, reset])

  return (
    <FormShell
      variant="dialog"
      open={open}
      onClose={onCancel}
      form={form}
      onSubmit={(values) =>
        onAdd({
          quantity: values.quantity,
          unitCost: parseBRLToNumericString(values.unitCost),
          salePrice: parseBRLToNumericString(values.salePrice)
        })
      }
      title={isEdit ? t('modelDialog.editTitle') : t('modelDialog.addTitle')}
      description={modelName}
      submitLabel={isEdit ? t('modelDialog.save') : t('modelDialog.add')}
      sections={[
        {
          id: 'entry',
          title: modelName,
          fields: ['quantity', 'unitCost', 'salePrice'],
          content: (
            <>
              <FormField
                control={form.control}
                name="quantity"
                label={t('modelDialog.quantity')}
                hint={fieldHints.quantity}
                required
                render={({ field }) => (
                  <FormInput
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    suffix={t('modelDialog.unit')}
                    name={field.name}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    value={Number.isNaN(field.value) ? '' : field.value}
                    onChange={(e) => field.onChange(e.target.valueAsNumber)}
                  />
                )}
              />
              <FormRow>
                <FormField
                  control={form.control}
                  name="unitCost"
                  label={t('modelDialog.unitCost')}
                  hint={fieldHints.currency}
                  required
                  render={({ field }) => (
                    <FormInput
                      {...field}
                      prefix="R$"
                      inputMode="decimal"
                      placeholder="0,00"
                      maxLength={10}
                      onChange={(e) =>
                        field.onChange(sanitizeDecimalInput(e.target.value))
                      }
                    />
                  )}
                />
                <FormField
                  control={form.control}
                  name="salePrice"
                  label={t('modelDialog.salePrice')}
                  hint={fieldHints.currency}
                  required
                  render={({ field }) => (
                    <FormInput
                      {...field}
                      prefix="R$"
                      inputMode="decimal"
                      placeholder="0,00"
                      maxLength={10}
                      onChange={(e) =>
                        field.onChange(sanitizeDecimalInput(e.target.value))
                      }
                    />
                  )}
                />
              </FormRow>
            </>
          )
        }
      ]}
    />
  )
}
