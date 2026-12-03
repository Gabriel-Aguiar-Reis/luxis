'use client'

import { useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormDescription,
  FormMessage
} from '@/components/ui/form'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/components/ui/popover'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command'
import { ChevronsUpDown, Plus, Square, SquareCheck } from 'lucide-react'
import { Calendar } from '@/components/ui/calendar'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter
} from '@/components/ui/card'
import { useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'next/navigation'
import { useRouter } from '@/lib/i18n/navigation'
import { useGetAvailableProductsToSell, useCreateSale } from '@/hooks/use-sales'
import {
  useGetCustomers,
  useCreateCustomer,
  GetAllCustomersResponse,
  CreateCustomerDto
} from '@/hooks/use-customers'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from 'cn'
import { format } from 'date-fns'
import { enUS, ptBR } from 'date-fns/locale'
import { AddCustomerDialog } from '@/components/sales/add-customer-dialog'
import { AddProductDialog } from '@/components/sales/add-product-dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { FieldLabel } from '@/components/ui/field'
import { useAuthStore } from '@/stores/use-auth-store'
import { useLocale, useTranslations } from 'next-intl'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText
} from '@/components/ui/input-group'
import { fieldHints, phonePattern } from '@/lib/form-guidance'

export type SaleFormValues = {
  productIds: string[]
  saleDate: string
  paymentMethod: 'CASH' | 'PIX' | 'DEBIT' | 'CREDIT' | 'EXCHANGE'
  numberInstallments: number
  installmentsInterval: number
  customerId: string
}

type CustomerFormValues = {
  name: string
  phone: string
}

export function SaleCreateForm() {
  const locale = useLocale()
  const t = useTranslations('SaleCreateForm')
  const tConfirmation = useTranslations('SaleConfirmation')
  const saleSchema = z
    .object({
      productIds: z
        .array(z.string().uuid())
        .min(1, t('validation.selectAtLeastOneProduct')),
      saleDate: z.string(),
      paymentMethod: z.enum(['CASH', 'PIX', 'DEBIT', 'CREDIT', 'EXCHANGE']),
      numberInstallments: z
        .number({ error: t('validation.installmentsRequired') })
        .int(t('validation.integerNumber'))
        .min(1, t('validation.minimumOne')),
      installmentsInterval: z
        .number({ error: t('validation.intervalRequired') })
        .int(t('validation.integerNumber'))
        .min(0, t('validation.minimumZero')),
      customerId: z.string().uuid({ message: t('validation.selectCustomer') })
    })
    .superRefine((data, ctx) => {
      if (
        (data.paymentMethod === 'CASH' || data.paymentMethod === 'PIX') &&
        data.numberInstallments < 1
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['numberInstallments'],
          message: t('validation.installmentsGreaterThanZero')
        })
      }
      if (
        (data.paymentMethod === 'CASH' || data.paymentMethod === 'PIX') &&
        data.installmentsInterval < 0
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['installmentsInterval'],
          message: t('validation.validInterval')
        })
      }
    })

  const customerSchema = z.object({
    name: z.string().trim().min(2, 'Nome deve ter pelo menos 2 caracteres'),
    phone: z
      .string()
      .regex(phonePattern, 'Telefone inválido. Use DDD + número.')
  })

  const queryClient = useQueryClient()
  const { data: res, isLoading: isLoadingProducts } =
    useGetAvailableProductsToSell()
  const { data: customers, isLoading: isLoadingCustomers } = useGetCustomers()
  const tUx = useTranslations('MobileUx')
  const { mutate: createCustomer } = useCreateCustomer(queryClient)
  const { mutate: createSale, isPending: isSubmitting } =
    useCreateSale(queryClient)
  const [isCashPayment, setIsCashPayment] = useState(true)
  const { user } = useAuthStore()

  const router = useRouter()

  const form = useForm<SaleFormValues>({
    resolver: zodResolver(saleSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      productIds: [],
      saleDate: new Date().toISOString(),
      paymentMethod: 'CASH',
      numberInstallments: 1,
      installmentsInterval: 0,
      customerId: ''
    }
  })

  const selectedProductIds =
    useWatch({ control: form.control, name: 'productIds' }) ?? []
  const selectedCustomerId = useWatch({
    control: form.control,
    name: 'customerId'
  })
  const paymentMethod = useWatch({
    control: form.control,
    name: 'paymentMethod'
  })

  const [openCustomer, setOpenCustomer] = useState(false)
  const [searchCustomer, setSearchCustomer] = useState('')
  const [showNewCustomerDialog, setShowNewCustomerDialog] = useState(false)
  const [showProductsDialog, setShowProductsDialog] = useState(false)
  const [searchProduct, setSearchProduct] = useState('')
  const [showCalendar, setShowCalendar] = useState(false)
  const currencyFormatter = new Intl.NumberFormat(
    locale === 'en' ? 'en-US' : 'pt-BR',
    {
      style: 'currency',
      currency: 'BRL'
    }
  )

  function onSubmit(data: SaleFormValues) {
    const payload = { ...data }
    if (
      (payload.paymentMethod === 'CASH' || payload.paymentMethod === 'PIX') &&
      isCashPayment
    ) {
      payload.numberInstallments = 1
      payload.installmentsInterval = 0
    }
    createSale(payload, {
      onSuccess: (response) => {
        const basePath = user?.role === 'ADMIN' ? '/home' : '/my-space'
        router.push(`${basePath}/sales/new/confirmation?saleId=${response.id}`)
      }
    })
  }

  function toggleProduct(id: string) {
    const current = form.getValues('productIds')
    if (current.includes(id)) {
      form.setValue(
        'productIds',
        current.filter((p) => p !== id),
        { shouldValidate: true }
      )
    } else {
      form.setValue('productIds', [...current, id], { shouldValidate: true })
    }
  }

  const newCustomerForm = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { name: '', phone: '' }
  })

  const handleCreateCustomer = newCustomerForm.handleSubmit((values) => {
    const dto: CreateCustomerDto = values
    createCustomer(dto, {
      onSuccess: (cust) => {
        form.setValue('customerId', cust.id, { shouldValidate: true })
        setShowNewCustomerDialog(false)
        newCustomerForm.reset()
      }
    })
  })

  const categories = res?.data || []

  // Calcula o total dos produtos selecionados
  const allProductsFlat = useMemo(
    () => categories.flatMap((c) => c.models.flatMap((m) => m.products)),
    [categories]
  )
  const selectedProducts = useMemo(
    () =>
      allProductsFlat.filter((p) =>
        selectedProductIds.includes(p.id as string)
      ),
    [allProductsFlat, selectedProductIds]
  )
  const totalAmount = useMemo(
    () =>
      selectedProducts.reduce((acc, p) => {
        const valueRaw: any = (p.salePrice as any).value
        const numeric =
          typeof valueRaw === 'string' ? parseFloat(valueRaw) : Number(valueRaw)
        return acc + (isNaN(numeric) ? 0 : numeric)
      }, 0),
    [selectedProducts]
  )

  // "Nova venda" a partir de um cliente (?customerId=): pré-seleciona se ele existir.
  const presetCustomerId = useSearchParams().get('customerId')
  useEffect(() => {
    if (!presetCustomerId || form.getValues('customerId')) return
    if ((customers || []).some((c) => c.id === presetCustomerId)) {
      form.setValue('customerId', presetCustomerId, { shouldValidate: true })
    }
  }, [presetCustomerId, customers, form])

  const selectedCustomer = useMemo(
    () => (customers || []).find((c) => c.id === selectedCustomerId),
    [customers, selectedCustomerId]
  )

  function getCustomerName(c: GetAllCustomersResponse[0] | undefined) {
    if (!c) return ''
    const name: any = (c as any).name
    if (typeof name === 'string') return name
    if (name && typeof name === 'object' && 'value' in name)
      return (name as any).value
    return ''
  }

  return (
    <>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex w-full justify-center px-4"
        >
          <Card className="flex w-full max-w-2xl flex-col max-md:overflow-visible md:max-h-[85dvh]">
            <CardHeader className="shrink-0">
              <CardTitle className="mb-2 text-xl sm:text-2xl">
                {t('title')}
              </CardTitle>
              <CardDescription>{t('description')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 md:overflow-auto">
              <FormField
                control={form.control}
                name="saleDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('saleDate')}</FormLabel>
                    <FormControl>
                      <Popover
                        open={showCalendar}
                        onOpenChange={setShowCalendar}
                      >
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-full justify-between font-normal sm:w-56"
                            type="button"
                          >
                            {field.value
                              ? format(new Date(field.value), 'P', {
                                  locale: locale === 'en' ? enUS : ptBR
                                })
                              : t('selectDate')}
                            <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            locale={locale === 'en' ? undefined : ptBR}
                            selected={new Date(field.value)}
                            onSelect={(date) => {
                              field.onChange(date ? date.toISOString() : '')
                              setShowCalendar(false)
                            }}
                          />
                        </PopoverContent>
                      </Popover>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Separator />

              <FormField
                control={form.control}
                name="customerId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('customer')}</FormLabel>
                    <FormControl>
                      <div className="flex gap-2">
                        <Popover
                          open={openCustomer}
                          onOpenChange={setOpenCustomer}
                        >
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              role="combobox"
                              aria-expanded={openCustomer}
                              className="flex-1 justify-between"
                              type="button"
                            >
                              {getCustomerName(selectedCustomer) ||
                                t('selectCustomer')}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-(--radix-popover-trigger-width) max-w-[calc(100vw-2rem)] p-0">
                            <Command shouldFilter={false}>
                              <CommandInput
                                placeholder={t('searchCustomer')}
                                value={searchCustomer}
                                onValueChange={setSearchCustomer}
                              />
                              <CommandList>
                                {isLoadingCustomers ? (
                                  <div className="space-y-2 p-2">
                                    <Skeleton className="h-8 w-full" />
                                    <Skeleton className="h-8 w-full" />
                                    <Skeleton className="h-8 w-full" />
                                  </div>
                                ) : (
                                  <CommandEmpty>
                                    {t('noCustomersFound')}
                                  </CommandEmpty>
                                )}
                                <CommandGroup>
                                  {(customers || [])
                                    .filter((c) => {
                                      if (!searchCustomer) return true
                                      const n = getCustomerName(c)
                                      return n
                                        ?.toLowerCase()
                                        .includes(searchCustomer.toLowerCase())
                                    })
                                    .map((c) => (
                                      <CommandItem
                                        key={c.id}
                                        value={c.id}
                                        className="flex justify-between"
                                        onSelect={() => {
                                          field.onChange(c.id)
                                          setOpenCustomer(false)
                                          setSearchCustomer('')
                                        }}
                                      >
                                        {getCustomerName(c)}
                                        {field.value === c.id ? (
                                          <SquareCheck className="h-4 w-4" />
                                        ) : (
                                          <Square className="h-4 w-4" />
                                        )}
                                      </CommandItem>
                                    ))}
                                  <CommandItem
                                    value="__new__"
                                    className="text-primary mt-2 flex items-center"
                                    onSelect={() => {
                                      setShowNewCustomerDialog(true)
                                    }}
                                  >
                                    <Plus className="mr-2 h-4 w-4" />
                                    {t('createNewCustomer')}
                                  </CommandItem>
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => setShowNewCustomerDialog(true)}
                        >
                          {t('newCustomer')}
                        </Button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Separator />

              <FormField
                control={form.control}
                name="productIds"
                render={() => (
                  <FormItem>
                    <FormLabel>{t('products')}</FormLabel>
                    <FormControl>
                      <Button
                        variant="outline"
                        className="w-full justify-between"
                        type="button"
                        onClick={() => setShowProductsDialog(true)}
                      >
                        {selectedProductIds.length > 0
                          ? t('selectedCount', {
                              count: selectedProductIds.length
                            })
                          : t('selectProducts')}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </FormControl>
                    <FormMessage />
                    {selectedProducts.length > 0 && (
                      <div className="mt-4 rounded border">
                        <div className="bg-muted px-3 py-2 text-sm font-medium">
                          {t('selectedProductsTitle')}
                        </div>
                        <div className="max-h-56 overflow-auto py-2">
                          {(() => {
                            // Agrupa por nome do modelo
                            const grouped = selectedProducts.reduce<
                              Record<string, typeof selectedProducts>
                            >((acc, p) => {
                              // Encontrar o modelName via categories
                              const modelName =
                                categories
                                  .flatMap((c) => c.models)
                                  .find((m) =>
                                    m.products.some((prod) => prod.id === p.id)
                                  )?.modelName || t('modelFallback')
                              if (!acc[modelName]) acc[modelName] = []
                              acc[modelName].push(p)
                              return acc
                            }, {})
                            return Object.entries(grouped).map(
                              ([modelName, items]) => (
                                <div key={modelName} className="px-3 py-2">
                                  <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                                    <span>
                                      {t('groupCount', {
                                        modelName,
                                        count: items.length
                                      })}
                                    </span>
                                  </div>
                                  <ul className="space-y-1 text-xs">
                                    {items.map((p) => {
                                      const priceRaw: any = (p.salePrice as any)
                                        .value
                                      const priceNum =
                                        typeof priceRaw === 'string'
                                          ? parseFloat(priceRaw)
                                          : Number(priceRaw)
                                      return (
                                        <li
                                          key={p.id as string}
                                          className="hover:bg-muted flex items-center gap-4 rounded px-2 py-1"
                                        >
                                          <span className="font-mono tracking-tight">
                                            {p.serialNumber || t('noSerial')}
                                          </span>
                                          <span className="text-muted-foreground mx-2 flex flex-1 items-center">
                                            <span className="border-border w-full border-t border-dashed" />
                                          </span>
                                          <span className="text-right font-medium">
                                            {currencyFormatter.format(priceNum)}
                                          </span>
                                        </li>
                                      )
                                    })}
                                  </ul>
                                </div>
                              )
                            )
                          })()}
                        </div>
                        <div className="flex items-center justify-between border-t px-3 py-2 text-xs">
                          <span className="text-muted-foreground">
                            {t('estimatedTotal')}
                          </span>
                          <span className="font-medium">
                            {currencyFormatter.format(totalAmount)}
                          </span>
                        </div>
                      </div>
                    )}
                  </FormItem>
                )}
              />

              <Separator />

              <FormField
                control={form.control}
                name="paymentMethod"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('paymentMethod')}</FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {['CASH', 'PIX', 'DEBIT', 'CREDIT', 'EXCHANGE'].map(
                          (pm) => (
                            <Button
                              key={pm}
                              type="button"
                              variant={
                                field.value === pm ? 'default' : 'outline'
                              }
                              onClick={() => field.onChange(pm)}
                              className={cn(
                                'text-sm',
                                field.value === pm && 'font-semibold'
                              )}
                            >
                              {pm === 'CASH' &&
                                tConfirmation('paymentMethods.CASH')}
                              {pm === 'PIX' &&
                                tConfirmation('paymentMethods.PIX')}
                              {pm === 'DEBIT' &&
                                tConfirmation('paymentMethods.DEBIT')}
                              {pm === 'CREDIT' &&
                                tConfirmation('paymentMethods.CREDIT')}
                              {pm === 'EXCHANGE' &&
                                tConfirmation('paymentMethods.EXCHANGE')}
                            </Button>
                          )
                        )}
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {(paymentMethod === 'CASH' || paymentMethod === 'PIX') && (
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={isCashPayment}
                    onCheckedChange={() => setIsCashPayment(!isCashPayment)}
                  />
                  <FieldLabel>{t('cashPayment')}</FieldLabel>
                </div>
              )}
              {((paymentMethod === 'CASH' && !isCashPayment) ||
                (paymentMethod === 'PIX' && !isCashPayment)) && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      disabled={isCashPayment}
                      name="numberInstallments"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('numberInstallments')}</FormLabel>
                          <FormControl>
                            <InputGroup>
                              <InputGroupInput
                                type="number"
                                min={1}
                                step={1}
                                inputMode="numeric"
                                placeholder={t('installmentsPlaceholder')}
                                value={field.value?.toString() ?? ''}
                                onChange={(e) =>
                                  field.onChange(Number(e.target.value))
                                }
                              />
                              <InputGroupAddon align="inline-end">
                                <InputGroupText>
                                  {tUx('installmentsUnit')}
                                </InputGroupText>
                              </InputGroupAddon>
                            </InputGroup>
                          </FormControl>
                          <FormDescription>
                            {fieldHints.installments}
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="installmentsInterval"
                      disabled={isCashPayment}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('installmentsInterval')}</FormLabel>
                          <FormControl>
                            <InputGroup>
                              <InputGroupInput
                                type="number"
                                min={0}
                                step={1}
                                inputMode="numeric"
                                placeholder={t('intervalPlaceholder')}
                                value={field.value?.toString() ?? ''}
                                onChange={(e) =>
                                  field.onChange(Number(e.target.value))
                                }
                              />
                              <InputGroupAddon align="inline-end">
                                <InputGroupText>
                                  {tUx('daysUnit')}
                                </InputGroupText>
                              </InputGroupAddon>
                            </InputGroup>
                          </FormControl>
                          <FormDescription>
                            {fieldHints.installmentInterval}
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </>
              )}
            </CardContent>
            <CardFooter className="bg-card/95 flex flex-col gap-2 border-t px-6 py-4 backdrop-blur-sm max-md:sticky max-md:bottom-0 max-md:z-10 max-md:pb-[calc(1rem+env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
                disabled={isSubmitting}
                className="w-full sm:w-auto"
              >
                {t('cancel')}
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto"
              >
                {isSubmitting ? t('saving') : t('submit')}
              </Button>
            </CardFooter>
          </Card>
        </form>
      </Form>

      <AddCustomerDialog
        showNewCustomerDialog={showNewCustomerDialog}
        setShowNewCustomerDialog={setShowNewCustomerDialog}
        newCustomerForm={newCustomerForm}
        handleCreateCustomer={handleCreateCustomer}
      />

      <AddProductDialog
        showProductsDialog={showProductsDialog}
        setShowProductsDialog={setShowProductsDialog}
        categories={categories}
        isLoading={isLoadingProducts}
        searchProduct={searchProduct}
        setSearchProduct={setSearchProduct}
        form={form}
        toggleProduct={toggleProduct}
        totalAmount={totalAmount}
      />
    </>
  )
}
