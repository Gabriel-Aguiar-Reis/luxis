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
import { CreateTransferDto } from '@/hooks/use-transfers'
import { useGetUsers } from '@/hooks/use-users'
import { useGetInventoryById } from '@/hooks/use-inventory'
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
import { GetInventoryByIdProduct } from '@/lib/api-types'
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useAuthStore } from '@/stores/use-auth-store'

type TransferFormValues = {
  productId: string
  fromResellerId: string
  toResellerId: string
}

export function TransferCreateDialog({
  isOpen,
  onClose,
  onCreate
}: {
  isOpen: boolean
  onClose: () => void
  onCreate: (dto: CreateTransferDto) => void
}) {
  const t = useTranslations('TransfersTable')
  const currentUser = useAuthStore((state) => state.user)
  // A revendedora sempre transfere do próprio estoque: não escolhe "doador".
  const isReseller = currentUser?.role === 'RESELLER'

  const transferSchema = React.useMemo(
    () =>
      z
        .object({
          productId: z.string().trim().min(1, t('errProduct')),
          fromResellerId: z.string().trim().min(1, t('errDonor')),
          toResellerId: z.string().trim().min(1, t('errReceiver'))
        })
        .refine((data) => data.fromResellerId !== data.toResellerId, {
          path: ['toResellerId'],
          message: t('errSame')
        }),
    [t]
  )

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<TransferFormValues>({
    resolver: zodResolver(transferSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      productId: '',
      fromResellerId: '',
      toResellerId: ''
    }
  })

  React.useEffect(() => {
    if (isOpen && isReseller && currentUser?.id) {
      setValue('fromResellerId', currentUser.id)
    }
  }, [isOpen, isReseller, currentUser?.id, setValue])

  const [openFrom, setOpenFrom] = React.useState(false)
  const [openTo, setOpenTo] = React.useState(false)
  const [openProduct, setOpenProduct] = React.useState(false)

  const fromResellerId = useWatch({ control, name: 'fromResellerId' })
  const toResellerId = useWatch({ control, name: 'toResellerId' })
  const productId = useWatch({ control, name: 'productId' })

  const { data: users } = useGetUsers()
  const resellers = React.useMemo(
    () => users?.filter((u: any) => u.role === 'RESELLER') || [],
    [users]
  )

  // Carrega apenas os inventários necessários (doador e recebedor)
  const { data: fromInventory } = useGetInventoryById(fromResellerId || '')
  const { data: toInventory } = useGetInventoryById(toResellerId || '')

  const selectedInventory = React.useMemo(() => {
    if (!fromResellerId || !fromInventory) return undefined
    if (Array.isArray(fromInventory)) return undefined
    return fromInventory
  }, [fromResellerId, fromInventory])

  const selectedToInventory = React.useMemo(() => {
    if (!toResellerId || !toInventory) return undefined
    if (Array.isArray(toInventory)) return undefined
    return toInventory
  }, [toResellerId, toInventory])

  const selectedProduct = React.useMemo(() => {
    if (!productId || !selectedInventory) return ''

    const product = selectedInventory.products.find(
      (p: GetInventoryByIdProduct) => p.id === productId
    )
    if (!product) return ''

    const model = selectedInventory.productModels?.find(
      (m) => m.id === product.modelId
    )
    const modelName = model?.name?.value || product.id
    return `${product.serialNumber.value} - ${modelName}`
  }, [productId, selectedInventory])

  const productsWithModel = React.useMemo(() => {
    if (
      !selectedInventory ||
      !selectedInventory.products ||
      !selectedInventory.productModels
    )
      return []

    // Criar um map de modelId -> productModel para facilitar a busca
    const modelMap = new Map(
      selectedInventory.productModels.map((model) => [model.id, model])
    )

    return selectedInventory.products.map((p: GetInventoryByIdProduct) => {
      const model = modelMap.get(p.modelId)
      return {
        id: p.id,
        label: model?.name?.value || p.id,
        serialNumber: p.serialNumber.value
      }
    })
  }, [selectedInventory])

  const [searchFromValue, setSearchFromValue] = useState('')
  const [searchToValue, setSearchToValue] = useState('')
  const [searchProductValue, setSearchProductValue] = useState('')

  const onSubmit = (data: TransferFormValues) => {
    // O backend usa o usuário logado como origem quando é revendedora.
    const dto: CreateTransferDto = isReseller
      ? { productId: data.productId, toResellerId: data.toResellerId }
      : data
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-150">
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle>{t('createTitle')}</DialogTitle>
            <DialogDescription>
              {isReseller
                ? t('createDescription')
                : t('createDescriptionAdmin')}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Origem (só a administradora escolhe) */}
              {!isReseller && (
                <div className="space-y-2">
                  <FieldLabel>{t('donor')}</FieldLabel>
                  <Popover open={openFrom} onOpenChange={setOpenFrom}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={openFrom}
                        className="w-full justify-between"
                      >
                        {fromResellerId
                          ? selectedInventory?.resellerName
                          : t('selectDonor')}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0">
                      <Command shouldFilter={false}>
                        <CommandInput
                          placeholder={t('searchDonor')}
                          value={searchFromValue}
                          onValueChange={setSearchFromValue}
                        />
                        <CommandList>
                          <CommandEmpty>{t('noDonorFound')}</CommandEmpty>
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
                                  className="flex justify-between"
                                  key={reseller.id}
                                  value={reseller.id}
                                  onSelect={(value) => {
                                    setValue('fromResellerId', value, {
                                      shouldValidate: true
                                    })
                                    if (value === toResellerId) {
                                      setValue('toResellerId', '', {
                                        shouldValidate: true
                                      })
                                    }
                                    setValue('productId', '', {
                                      shouldValidate: true
                                    })
                                    setOpenFrom(false)
                                    setSearchFromValue('')
                                  }}
                                >
                                  {`${reseller.name?.value} ${reseller.surname?.value}` ||
                                    reseller.id}
                                  {fromResellerId === reseller.id ? (
                                    <SquareCheck className={'h-4 w-4'} />
                                  ) : (
                                    <Square className={'h-4 w-4'} />
                                  )}
                                </CommandItem>
                              ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                  {errors.fromResellerId && (
                    <p className="text-destructive text-sm">
                      {errors.fromResellerId.message}
                    </p>
                  )}
                </div>
              )}
              {/* Recebedor */}
              <div className="space-y-2">
                <FieldLabel>{t('receiver')}</FieldLabel>
                <Popover open={openTo} onOpenChange={setOpenTo}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={openTo}
                      className="w-full justify-between"
                    >
                      {toResellerId
                        ? selectedToInventory?.resellerName
                        : t('selectReceiver')}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0">
                    <Command shouldFilter={false}>
                      <CommandInput
                        placeholder={t('searchReceiver')}
                        value={searchToValue}
                        onValueChange={setSearchToValue}
                      />
                      <CommandList>
                        <CommandEmpty>{t('noReceiverFound')}</CommandEmpty>
                        <CommandGroup>
                          {resellers
                            .filter((r) => r.id !== fromResellerId)
                            .filter((reseller) => {
                              if (!searchToValue) return true
                              const name =
                                `${reseller.name?.value || ''} ${reseller.surname?.value || ''}`.toLowerCase()
                              return name.includes(searchToValue.toLowerCase())
                            })
                            .map((reseller) => (
                              <CommandItem
                                key={reseller.id}
                                value={reseller.id}
                                className="flex justify-between"
                                onSelect={(value) => {
                                  setValue('toResellerId', value, {
                                    shouldValidate: true
                                  })
                                  setOpenTo(false)
                                  setSearchToValue('')
                                }}
                              >
                                {`${reseller.name?.value} ${reseller.surname?.value}` ||
                                  reseller.id}
                                {toResellerId === reseller.id ? (
                                  <SquareCheck className={'h-4 w-4'} />
                                ) : (
                                  <Square className={'h-4 w-4'} />
                                )}
                              </CommandItem>
                            ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                {errors.toResellerId && (
                  <p className="text-destructive text-sm">
                    {errors.toResellerId.message}
                  </p>
                )}
              </div>
              {/* Produto */}
              <div className="space-y-2 sm:col-span-2">
                <FieldLabel>{t('product')}</FieldLabel>
                <Popover open={openProduct} onOpenChange={setOpenProduct}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={openProduct}
                      className="w-full justify-between"
                      disabled={
                        !fromResellerId || productsWithModel.length === 0
                      }
                    >
                      {productId ? selectedProduct : t('selectProduct')}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0">
                    <Command shouldFilter={false}>
                      <CommandInput
                        placeholder={t('searchProduct')}
                        value={searchProductValue}
                        onValueChange={setSearchProductValue}
                      />
                      <CommandList>
                        <CommandEmpty>{t('noProductFound')}</CommandEmpty>
                        <CommandGroup>
                          {productsWithModel
                            .filter((product) => {
                              if (!searchProductValue) return true
                              const label =
                                `${product.serialNumber} - ${product.label}`.toLowerCase()
                              return label.includes(
                                searchProductValue.toLowerCase()
                              )
                            })
                            .map((product) => (
                              <CommandItem
                                key={product.id}
                                value={product.id}
                                className="flex justify-between"
                                onSelect={() => {
                                  setValue('productId', product.id, {
                                    shouldValidate: true
                                  })
                                  setOpenProduct(false)
                                  setSearchProductValue('')
                                }}
                              >
                                {`${product.serialNumber} - ${product.label}`}
                                {productId === product.id ? (
                                  <SquareCheck className={'h-4 w-4'} />
                                ) : (
                                  <Square className={'h-4 w-4'} />
                                )}
                              </CommandItem>
                            ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                {isReseller &&
                  fromResellerId &&
                  selectedInventory &&
                  productsWithModel.length === 0 && (
                    <p className="text-muted-foreground text-sm">
                      {t('noStockHint')}
                    </p>
                  )}
                {errors.productId && (
                  <p className="text-destructive text-sm">
                    {errors.productId.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <ButtonGroup className="w-full justify-end sm:w-fit">
              <ButtonGroup>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleClose}
                  className="w-full sm:w-auto"
                >
                  {t('cancel')}
                </Button>
              </ButtonGroup>
              <ButtonGroup>
                <Button
                  type="submit"
                  loading={isSubmitting}
                  className="w-full sm:w-auto"
                >
                  {t('create')}
                </Button>
              </ButtonGroup>
            </ButtonGroup>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
