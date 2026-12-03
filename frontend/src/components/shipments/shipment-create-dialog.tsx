import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FieldLabel } from '@/components/ui/field'
import { useGetUsers } from '@/hooks/use-users'
import { useGetAvailableProducts } from '@/hooks/use-products'
import { useGetModels } from '@/hooks/use-product-models'
import * as React from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/components/ui/popover'
import { ChevronsUpDown, Square, SquareCheck } from 'lucide-react'
import { useState } from 'react'
import { CreateShipmentDto } from '@/hooks/use-shipments'
import { AddShipmentProductDialog } from '@/components/shipments/add-shipment-product-dialog'
import { useTranslations } from 'next-intl'

const shipmentSchema = z.object({
  resellerId: z.string().trim().min(1, 'Selecione uma revendedora'),
  productIds: z
    .array(z.string().trim().min(1))
    .min(1, 'Selecione ao menos um produto')
})

type ShipmentFormValues = z.infer<typeof shipmentSchema>

export function ShipmentCreateDialog({
  isOpen,
  onClose,
  onCreate
}: {
  isOpen: boolean
  onClose: () => void
  onCreate: (dto: CreateShipmentDto) => void
}) {
  const t = useTranslations('ShipmentCreateDialog')
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<ShipmentFormValues>({
    resolver: zodResolver(shipmentSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      resellerId: '',
      productIds: []
    }
  })

  const [openFrom, setOpenFrom] = React.useState(false)
  const [showProductsDialog, setShowProductsDialog] = React.useState(false)

  const resellerId = useWatch({ control, name: 'resellerId' })
  const productIds = useWatch({ control, name: 'productIds' }) ?? []

  const { data: users } = useGetUsers()
  const { data: availableProducts } = useGetAvailableProducts()
  const { data: productModels } = useGetModels()

  const resellers = React.useMemo(
    () => users?.filter((u: any) => u.role === 'RESELLER') || [],
    [users]
  )

  // Montar estrutura de inventário fake a partir dos produtos disponíveis
  const availableInventory = React.useMemo(() => {
    if (!availableProducts || !productModels) return undefined

    return {
      resellerId: 'available',
      resellerName: 'Produtos Disponíveis',
      products: availableProducts.map((p: any) => ({
        id: p.id,
        serialNumber: { value: p.serialNumber?.value || '' },
        modelId: p.modelId,
        batchId: p.batchId,
        unitCost: { value: p.unitCost?.value || '0' },
        salePrice: { value: p.salePrice?.value || '0' },
        status: p.status
      })),
      productModels: availableProducts.map((p: any) => {
        const model = productModels.find((m: any) => m.id === p.modelId)
        return {
          id: model?.id || p.modelId,
          name: { value: model?.name?.value || 'Desconhecido' },
          categoryId: model?.categoryId || '',
          suggestedPrice: { value: model?.suggestedPrice?.value || '0' },
          description: model?.description,
          photoUrl: model?.photoUrl,
          status: model?.status || 'ACTIVE'
        }
      })
    }
  }, [availableProducts, productModels])

  const [searchFromValue, setSearchFromValue] = useState('')
  const [searchProductValue, setSearchProductValue] = useState('')

  function toggleProduct(id: string) {
    const current = productIds
    if (current.includes(id)) {
      setValue(
        'productIds',
        current.filter((p) => p !== id),
        { shouldValidate: true }
      )
    } else {
      setValue('productIds', [...current, id], { shouldValidate: true })
    }
  }

  const onSubmit = (data: ShipmentFormValues) => {
    const dto: CreateShipmentDto = data
    onCreate(dto)
    onClose()
    reset()
  }

  const handleClose = () => {
    reset()
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-150">
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg">
              {t('title')}
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              {t('description')}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 py-3 sm:gap-4 sm:py-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
              {/* Revendedor */}
              <div className="space-y-2">
                <FieldLabel className="text-xs sm:text-sm">
                  {t('reseller')}
                </FieldLabel>
                <Popover open={openFrom} onOpenChange={setOpenFrom}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={openFrom}
                      className="h-9 w-full justify-between text-xs sm:h-10 sm:text-sm"
                    >
                      <span className="truncate">
                        {resellerId
                          ? resellers.find((r: any) => r.id === resellerId)
                              ?.name?.value +
                            ' ' +
                            resellers.find((r: any) => r.id === resellerId)
                              ?.surname?.value
                          : t('selectReseller')}
                      </span>
                      <ChevronsUpDown className="ml-2 h-3 w-3 shrink-0 opacity-50 sm:h-4 sm:w-4" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0">
                    <Command shouldFilter={false}>
                      <CommandInput
                        placeholder={t('searchReseller')}
                        value={searchFromValue}
                        onValueChange={setSearchFromValue}
                        className="text-base md:text-sm"
                      />
                      <CommandList>
                        <CommandEmpty className="text-xs sm:text-sm">
                          {t('noResellersFound')}
                        </CommandEmpty>
                        <CommandGroup>
                          {resellers
                            .filter((reseller) => {
                              if (!searchFromValue) return true
                              const name =
                                `${reseller.name?.value || ''} ${reseller.surname?.value || ''}`.toLowerCase()
                              return name.includes(
                                searchFromValue.toLowerCase()
                              )
                            })
                            .map((reseller) => (
                              <CommandItem
                                className="flex justify-between text-xs sm:text-sm"
                                key={reseller.id}
                                value={reseller.id}
                                onSelect={(value) => {
                                  setValue('resellerId', value, {
                                    shouldValidate: true
                                  })
                                  setValue('productIds', [], {
                                    shouldValidate: true
                                  })
                                  setOpenFrom(false)
                                  setSearchFromValue('')
                                }}
                              >
                                {`${reseller.name?.value} ${reseller.surname?.value}` ||
                                  reseller.id}
                                {resellerId === reseller.id ? (
                                  <SquareCheck
                                    className={'h-3 w-3 sm:h-4 sm:w-4'}
                                  />
                                ) : (
                                  <Square className={'h-3 w-3 sm:h-4 sm:w-4'} />
                                )}
                              </CommandItem>
                            ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                {errors.resellerId && (
                  <p className="text-destructive text-xs sm:text-sm">
                    {errors.resellerId.message}
                  </p>
                )}
              </div>
              {/* Produtos */}
              <div className="space-y-2 sm:col-span-2">
                <FieldLabel className="text-xs sm:text-sm">
                  {t('products')}
                </FieldLabel>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!resellerId}
                  onClick={() => setShowProductsDialog(true)}
                  className="h-9 w-full justify-start text-xs font-normal sm:h-10 sm:text-sm"
                >
                  <ChevronsUpDown className="mr-2 h-3 w-3 shrink-0 opacity-50 sm:h-4 sm:w-4" />
                  <span className="truncate">
                    {productIds && productIds.length > 0
                      ? t('selectedProductsCount', { count: productIds.length })
                      : t('selectProducts')}
                  </span>
                </Button>
                {productIds && productIds.length > 0 && (
                  <p className="text-muted-foreground text-[10px] sm:text-xs">
                    {t('selectedProductsCount', { count: productIds.length })}
                  </p>
                )}
                {errors.productIds && (
                  <p className="text-destructive text-xs sm:text-sm">
                    {errors.productIds.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-row sm:gap-0">
            <ButtonGroup className="w-full justify-end sm:w-fit">
              <ButtonGroup>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleClose}
                  className="w-full text-xs sm:w-auto sm:text-sm"
                >
                  {t('cancel')}
                </Button>
              </ButtonGroup>
              <ButtonGroup>
                <Button
                  type="submit"
                  loading={isSubmitting}
                  className="w-full text-xs sm:w-auto sm:text-sm"
                >
                  {t('createShipment')}
                </Button>
              </ButtonGroup>
            </ButtonGroup>
          </DialogFooter>
        </form>
      </DialogContent>

      {availableInventory && (
        <AddShipmentProductDialog
          open={showProductsDialog}
          onOpenChange={setShowProductsDialog}
          inventory={availableInventory}
          selectedProductIds={productIds}
          onToggleProduct={toggleProduct}
          searchValue={searchProductValue}
          onSearchChange={setSearchProductValue}
        />
      )}
    </Dialog>
  )
}
