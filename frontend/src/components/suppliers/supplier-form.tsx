import { Phone, Truck } from 'lucide-react'
import type { UseFormReturn } from 'react-hook-form'
import { z } from 'zod'
import { FormField, FormInput } from '@/components/form'
import { fieldHints, onlyPhoneChars, phonePattern } from '@/lib/form-guidance'

export const supplierSchema = z.object({
  name: z.string().trim().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  phone: z.string().regex(phonePattern, 'Telefone inválido. Use DDD + número.')
})

export type SupplierFormValues = z.infer<typeof supplierSchema>

/** Campos compartilhados entre criar e editar fornecedor. */
export function SupplierFields({
  form
}: {
  form: UseFormReturn<SupplierFormValues>
}) {
  return (
    <>
      <FormField
        control={form.control}
        name="name"
        label="Nome"
        hint={fieldHints.name}
        required
        render={({ field }) => (
          <FormInput
            {...field}
            icon={Truck}
            placeholder="Nome do fornecedor"
            maxLength={80}
          />
        )}
      />
      <FormField
        control={form.control}
        name="phone"
        label="Telefone"
        hint={fieldHints.phone}
        required
        render={({ field }) => (
          <FormInput
            {...field}
            icon={Phone}
            prefix="+55"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="(12) 98123-4567"
            onChange={(e) => field.onChange(onlyPhoneChars(e.target.value))}
          />
        )}
      />
    </>
  )
}
