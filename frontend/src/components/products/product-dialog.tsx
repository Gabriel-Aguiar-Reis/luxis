'use client'

import { useState } from 'react'
import { sanitizeDecimalInput, toCurrencyString } from '@/lib/form-guidance'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Input } from '@/components/ui/input'
import { FieldDescription, FieldLabel } from '@/components/ui/field'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Product, ProductModel } from '@/lib/api-types'
import { UpdateProductDto } from '@/hooks/use-products'
import { useTranslations } from 'next-intl'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText
} from '@/components/ui/input-group'
import { fieldHints } from '@/lib/form-guidance'

type ProductDialogProps = {
  product: Product | null
  models: ProductModel[]
  isOpen: boolean
  onClose: () => void
  onSave: (id: string, dto: UpdateProductDto) => void | Promise<void>
}

export function ProductDialog({
  product,
  models,
  isOpen,
  onClose,
  onSave
}: ProductDialogProps) {
  const t = useTranslations('ProductDialog')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState<Partial<UpdateProductDto>>({
    unitCost: product?.unitCost.value || '',
    salePrice: product?.salePrice.value || ''
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData({
      ...formData,
      [name]:
        name === 'unitCost' || name === 'salePrice'
          ? sanitizeDecimalInput(value)
          : value
    })
  }

  const handleClose = () => {
    setFormData({
      unitCost: product?.unitCost.value || '',
      salePrice: product?.salePrice.value || ''
    })
    onClose()
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    const dto = {
      ...formData,
      ...(formData.unitCost
        ? { unitCost: toCurrencyString(formData.unitCost) }
        : {}),
      ...(formData.salePrice
        ? { salePrice: toCurrencyString(formData.salePrice) }
        : {})
    }
    try {
      await onSave(product!.id, dto)
      onClose()
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!product) {
    return
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-150">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel htmlFor="serialNumber">
                  {t('serialNumber')}
                </FieldLabel>
                <Input
                  id="serialNumber"
                  name="serialNumber"
                  value={product.serialNumber.value || ''}
                  placeholder={t('serialNumberPlaceholder')}
                  disabled
                />
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="status">{t('status')}</FieldLabel>
                <Select value={formData.status || 'IN_STOCK'} disabled>
                  <SelectTrigger id="status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="IN_STOCK">
                      {t('statuses.IN_STOCK')}
                    </SelectItem>
                    <SelectItem value="ASSIGNED">
                      {t('statuses.ASSIGNED')}
                    </SelectItem>
                    <SelectItem value="SOLD">{t('statuses.SOLD')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel htmlFor="modelId">{t('model')}</FieldLabel>
                <Select value={product.modelId || ''} disabled>
                  <SelectTrigger id="modelId">
                    <SelectValue placeholder={t('selectModel')} />
                  </SelectTrigger>
                  <SelectContent>
                    {models.map((model) => (
                      <SelectItem key={model.id} value={model.id}>
                        {model.name.value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="batchId">{t('batch')}</FieldLabel>
                <Input
                  id="batchId"
                  name="batchId"
                  value={product.batchId || ''}
                  placeholder={t('batchPlaceholder')}
                  disabled
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel htmlFor="unitCost">{t('unitCost')}</FieldLabel>
                <InputGroup>
                  <InputGroupAddon>
                    <InputGroupText>R$</InputGroupText>
                  </InputGroupAddon>
                  <InputGroupInput
                    id="unitCost"
                    name="unitCost"
                    type="text"
                    inputMode="decimal"
                    value={formData.unitCost || ''}
                    onChange={handleChange}
                    placeholder={t('pricePlaceholder')}
                    aria-describedby="product-unit-cost-hint"
                    required
                  />
                </InputGroup>
                <FieldDescription
                  id="product-unit-cost-hint"
                  className="text-xs"
                >
                  {fieldHints.currency}
                </FieldDescription>
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="salePrice">{t('salePrice')}</FieldLabel>
                <InputGroup>
                  <InputGroupAddon>
                    <InputGroupText>R$</InputGroupText>
                  </InputGroupAddon>
                  <InputGroupInput
                    id="salePrice"
                    name="salePrice"
                    type="text"
                    inputMode="decimal"
                    value={formData.salePrice || ''}
                    onChange={handleChange}
                    placeholder={t('pricePlaceholder')}
                    aria-describedby="product-sale-price-hint"
                    required
                  />
                </InputGroup>
                <FieldDescription
                  id="product-sale-price-hint"
                  className="text-xs"
                >
                  {fieldHints.currency}
                </FieldDescription>
              </div>
            </div>
          </div>

          <DialogFooter>
            <ButtonGroup className="w-full justify-end sm:w-fit">
              <ButtonGroup>
                <Button type="button" variant="outline" onClick={handleClose}>
                  {t('cancel')}
                </Button>
              </ButtonGroup>
              <ButtonGroup>
                <Button type="submit" loading={isSubmitting}>
                  {t('saveChanges')}
                </Button>
              </ButtonGroup>
            </ButtonGroup>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
