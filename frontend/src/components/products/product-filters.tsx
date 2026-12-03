'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { FieldLabel } from '@/components/ui/field'
import { X } from 'lucide-react'
import { Product, Category, ProductModel } from '@/lib/api-types'
import { useTranslations } from 'next-intl'

type ProductStatus = Product['status']

type ProductFiltersProps = {
  onFilterChange: (filters: ProductFiltersType) => void
  initialFilters?: ProductFiltersType
  categories: Category[]
  productModels: ProductModel[]
}

type ProductFiltersType = {
  serialNumber?: string
  status?: ProductStatus
  categoryId?: string
  modelId?: string
  minPrice?: number
  maxPrice?: number
}

export function ProductFilters({
  onFilterChange,
  initialFilters = {},
  categories,
  productModels
}: ProductFiltersProps) {
  const t = useTranslations('ProductsFilters')
  const [filters, setFilters] = useState<ProductFiltersType>(initialFilters)

  const updateFilter = (key: keyof ProductFiltersType, value: any) => {
    const newFilters = { ...filters, [key]: value }

    if (value === '' || value === undefined) {
      delete newFilters[key]
    }

    setFilters(newFilters)
    onFilterChange(newFilters)
  }

  const clearAllFilters = () => {
    setFilters({})
    onFilterChange({})
  }

  return (
    <div className="rounded-md border p-4">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-medium">{t('title')}</h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={clearAllFilters}
          disabled={Object.keys(filters).length === 0}
        >
          <X className="mr-2 h-3 w-3" />
          {t('clearFilters')}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
        <div className="space-y-2">
          <FieldLabel htmlFor="serial-number-filter">
            {t('serialNumber')}
          </FieldLabel>
          <Input
            id="serial-number-filter"
            type="text"
            placeholder={t('serialNumberPlaceholder')}
            value={filters.serialNumber || ''}
            onChange={(e) => updateFilter('serialNumber', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <FieldLabel htmlFor="status-filter">{t('status')}</FieldLabel>
          <Select
            value={filters.status || ''}
            onValueChange={(value) =>
              updateFilter('status', value || undefined)
            }
          >
            <SelectTrigger id="status-filter">
              <SelectValue placeholder={t('allStatuses')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="IN_STOCK">{t('statuses.IN_STOCK')}</SelectItem>
              <SelectItem value="SOLD">{t('statuses.SOLD')}</SelectItem>
              <SelectItem value="ASSIGNED">{t('statuses.ASSIGNED')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <FieldLabel htmlFor="category-filter">{t('category')}</FieldLabel>
          <Select
            value={filters.categoryId || ''}
            onValueChange={(value) =>
              updateFilter('categoryId', value || undefined)
            }
          >
            <SelectTrigger id="category-filter">
              <SelectValue placeholder={t('allCategories')} />
            </SelectTrigger>
            <SelectContent>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {category.name.value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <FieldLabel htmlFor="model-filter">{t('model')}</FieldLabel>
          <Select
            value={filters.modelId || ''}
            onValueChange={(value) =>
              updateFilter('modelId', value || undefined)
            }
          >
            <SelectTrigger id="model-filter">
              <SelectValue placeholder={t('allModels')} />
            </SelectTrigger>
            <SelectContent>
              {productModels.map((model) => (
                <SelectItem key={model.id} value={model.id}>
                  {model.name.value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <FieldLabel htmlFor="min-price">{t('minPrice')}</FieldLabel>
          <Input
            id="min-price"
            type="number"
            inputMode="decimal"
            placeholder={t('pricePlaceholder')}
            step="0.01"
            min="0"
            value={filters.minPrice || ''}
            onChange={(e) => {
              const value = e.target.value ? Number(e.target.value) : undefined
              updateFilter('minPrice', value)
            }}
          />
        </div>

        <div className="space-y-2">
          <FieldLabel htmlFor="max-price">{t('maxPrice')}</FieldLabel>
          <Input
            id="max-price"
            type="number"
            inputMode="decimal"
            placeholder={t('pricePlaceholder')}
            step="0.01"
            min="0"
            value={filters.maxPrice || ''}
            onChange={(e) => {
              const value = e.target.value ? Number(e.target.value) : undefined
              updateFilter('maxPrice', value)
            }}
          />
        </div>
      </div>
    </div>
  )
}
