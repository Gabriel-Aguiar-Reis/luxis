'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from '@/components/ui/dialog'
import { useCloudinaryUpload } from '@/hooks/use-cloudinary-upload'
import { FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Category } from '@/lib/api-types'
import {
  CreateCategoryDto,
  GetAllCategoriesResponse,
  useCreateCategory
} from '@/hooks/use-categories'
import { useQueryClient } from '@tanstack/react-query'
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/components/ui/popover'
import { ChevronsUpDown, Plus } from 'lucide-react'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command'
import { NewCategoryDialog } from '@/components/categories/new-category-dialog'

import { v4 as uuidv4 } from 'uuid'
import { useTranslations } from 'next-intl'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText
} from '@/components/ui/input-group'
import {
  fieldHints,
  sanitizeDecimalInput,
  toCurrencyString
} from '@/lib/form-guidance'

export type NewModelDialogProps = {
  open: boolean
  onClose: () => void
  categories: GetAllCategoriesResponse
  onAdd: (entry: any) => void
}

export function NewModelDialog({
  open,
  onClose,
  categories,
  onAdd
}: NewModelDialogProps) {
  const t = useTranslations('NewModelDialog')
  const queryClient = useQueryClient()

  const [modelName, setModelName] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [suggestedPrice, setSuggestedPrice] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [_photoFile, setPhotoFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { upload, loading: uploadingImage } = useCloudinaryUpload()

  // CATEGORY
  const [openCategory, setOpenCategory] = useState(false)
  const [searchCategory, setSearchCategory] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(
    null
  )
  const [showNewCategoryDialog, setShowNewCategoryDialog] = useState(false)

  const { mutateAsync: createCategory } = useCreateCategory(queryClient)

  async function handleCreateCategory(data: CreateCategoryDto) {
    const response = await createCategory(data)
    const newCategory = (response as any)?.data as Category
    return {
      ...newCategory,
      status: newCategory?.status || 'ACTIVE'
    } as Category
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) {
      setPhotoFile(file)
      try {
        const url = await upload(file)
        setPhotoUrl(url)
      } catch (_err) {
        setError(t('uploadImageError'))
      }
    }
  }

  function handleSave() {
    if (!modelName || !categoryId || !suggestedPrice) {
      setError(t('requiredFieldsError'))
      return
    }
    const dto = {
      modelId: uuidv4(),
      modelName,
      categoryId,
      quantity: 1,
      unitCost: toCurrencyString(suggestedPrice),
      salePrice: toCurrencyString(suggestedPrice),
      photoUrl:
        photoUrl !== ''
          ? photoUrl
          : 'https://dummyimage.com/500x500/cccccc/000000.png&text=Luxis'
    }
    onAdd(dto)
    setModelName('')
    setCategoryId('')
    setSelectedCategory(null)
    setSuggestedPrice('')
    setPhotoUrl('')
    setPhotoFile(null)
    setError(null)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div>
            <FieldLabel>{t('modelName')}</FieldLabel>
            <Input
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <FieldLabel>{t('category')}</FieldLabel>
            <Popover open={openCategory} onOpenChange={setOpenCategory}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={openCategory}
                  className="w-full justify-between"
                >
                  {selectedCategory
                    ? selectedCategory.name.value
                    : t('selectCategory')}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0">
                <Command shouldFilter={false}>
                  <CommandInput
                    placeholder={t('searchCategory')}
                    value={searchCategory}
                    onValueChange={setSearchCategory}
                  />
                  <CommandList>
                    <CommandEmpty>{t('noCategoriesFound')}</CommandEmpty>
                    <CommandGroup>
                      {categories &&
                        categories
                          .filter((category) => {
                            if (!searchCategory) return true
                            return category.name.value
                              .toLowerCase()
                              .includes(searchCategory.toLowerCase())
                          })
                          .map((category) => (
                            <CommandItem
                              key={category.id}
                              value={category.id}
                              onSelect={() => {
                                setSelectedCategory(category)
                                setCategoryId(category.id)
                                setOpenCategory(false)
                                setSearchCategory('')
                              }}
                            >
                              {category.name.value}
                            </CommandItem>
                          ))}
                      <CommandItem
                        value="__new__"
                        className="text-primary mt-2 flex items-center"
                        onSelect={() => setShowNewCategoryDialog(true)}
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        {t('createNewCategory')}
                      </CommandItem>
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            <NewCategoryDialog
              open={showNewCategoryDialog}
              onClose={() => setShowNewCategoryDialog(false)}
              onAdd={(category) => {
                setSelectedCategory(category)
                setShowNewCategoryDialog(false)
              }}
              onCreateCategory={async (name: string) => {
                return handleCreateCategory({ name })
              }}
            />
          </div>
          <div>
            <FieldLabel>{t('suggestedPrice')}</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <InputGroupText>R$</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput
                type="text"
                inputMode="decimal"
                value={suggestedPrice}
                onChange={(e) => {
                  setSuggestedPrice(sanitizeDecimalInput(e.target.value))
                }}
                placeholder="149,90"
                maxLength={10}
                aria-describedby="new-model-price-hint"
              />
            </InputGroup>
            <FieldDescription id="new-model-price-hint" className="text-xs">
              {fieldHints.currency}
            </FieldDescription>
          </div>
          <div>
            <FieldLabel>{t('optionalImage')}</FieldLabel>
            <Input
              type="file"
              accept="image/*"
              onChange={handleUpload}
              disabled={uploadingImage}
            />
            {photoUrl && (
              <img
                src={photoUrl}
                alt={t('imagePreviewAlt')}
                className="mt-2 h-16 w-16 rounded object-cover"
              />
            )}
          </div>
          {error && <span className="text-xs text-red-500">{error}</span>}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="button" onClick={handleSave} disabled={uploadingImage}>
            {t('add')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
