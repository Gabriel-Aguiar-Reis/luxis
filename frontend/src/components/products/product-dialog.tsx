'use client'

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import {
  FormField,
  FormFieldLayout,
  FormInput,
  FormRow,
  FormShell
} from '@/components/form'
import {
  fieldHints,
  sanitizeDecimalInput,
  toCurrencyString
} from '@/lib/form-guidance'
import type { Product, ProductModel } from '@/lib/api-types'
import type { UpdateProductDto } from '@/hooks/use-products'

type ProductDialogProps = {
  product: Product | null
  models: ProductModel[]
  isOpen: boolean
  onClose: () => void
  onSave: (id: string, dto: UpdateProductDto) => void | Promise<void>
}

type ProductFormValues = { unitCost: string; salePrice: string }

const clean = (label: string) => label.replace(/\s*\*$/, '').trim()

export function ProductDialog({
  product,
  models,
  isOpen,
  onClose,
  onSave
}: ProductDialogProps) {
  const t = useTranslations('ProductDialog')
  const defaults = {
    unitCost: product?.unitCost.value || '',
    salePrice: product?.salePrice.value || ''
  }
  const form = useForm<ProductFormValues>({ defaultValues: defaults })

  useEffect(() => {
    form.reset({
      unitCost: product?.unitCost.value || '',
      salePrice: product?.salePrice.value || ''
    })
  }, [product, form])

  if (!product) {
    return null
  }

  const modelName =
    models.find((m) => m.id === product.modelId)?.name.value ?? ''
  const required = (value: string) => (value ? true : t('pricePlaceholder'))

  const handleClose = () => {
    form.reset(defaults)
    onClose()
  }

  return (
    <FormShell
      variant="sheet"
      open={isOpen}
      onClose={handleClose}
      form={form}
      onSubmit={async (values) => {
        await onSave(product.id, {
          unitCost: toCurrencyString(values.unitCost),
          salePrice: toCurrencyString(values.salePrice)
        })
        onClose()
      }}
      title={t('title')}
      description={t('description')}
      submitLabel={t('saveChanges')}
      cancelLabel={t('cancel')}
      sections={[
        {
          id: 'piece',
          title: t('model'),
          content: (
            <>
              <FormFieldLayout label={t('serialNumber')}>
                {(ids) => (
                  <FormInput
                    {...ids}
                    value={product.serialNumber.value || ''}
                    disabled
                    readOnly
                  />
                )}
              </FormFieldLayout>
              <FormFieldLayout label={t('model')}>
                {(ids) => (
                  <FormInput {...ids} value={modelName} disabled readOnly />
                )}
              </FormFieldLayout>
              <FormRow>
                <FormFieldLayout label={t('status')}>
                  {(ids) => (
                    <FormInput
                      {...ids}
                      value={t(`statuses.${product.status || 'IN_STOCK'}`)}
                      disabled
                      readOnly
                    />
                  )}
                </FormFieldLayout>
                <FormFieldLayout label={t('batch')}>
                  {(ids) => (
                    <FormInput
                      {...ids}
                      value={product.batchId || ''}
                      disabled
                      readOnly
                    />
                  )}
                </FormFieldLayout>
              </FormRow>
            </>
          )
        },
        {
          id: 'prices',
          title: t('salePrice'),
          fields: ['unitCost', 'salePrice'],
          content: (
            <FormRow>
              <FormField
                control={form.control}
                name="unitCost"
                label={clean(t('unitCost'))}
                hint={fieldHints.currency}
                required
                rules={{ validate: required }}
                render={({ field }) => (
                  <FormInput
                    {...field}
                    prefix="R$"
                    inputMode="decimal"
                    placeholder={t('pricePlaceholder')}
                    onChange={(e) =>
                      field.onChange(sanitizeDecimalInput(e.target.value))
                    }
                  />
                )}
              />
              <FormField
                control={form.control}
                name="salePrice"
                label={clean(t('salePrice'))}
                hint={fieldHints.currency}
                required
                rules={{ validate: required }}
                render={({ field }) => (
                  <FormInput
                    {...field}
                    prefix="R$"
                    inputMode="decimal"
                    placeholder={t('pricePlaceholder')}
                    onChange={(e) =>
                      field.onChange(sanitizeDecimalInput(e.target.value))
                    }
                  />
                )}
              />
            </FormRow>
          )
        }
      ]}
    />
  )
}
