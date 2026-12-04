import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { FormShell } from '@/components/form'
import type { UpdateSupplierDto } from '@/hooks/use-suppliers'
import type { Supplier } from '@/lib/api-types'
import {
  SupplierFields,
  type SupplierFormValues,
  supplierSchema
} from '@/components/suppliers/supplier-form'

type SupplierDialogProps = {
  isOpen: boolean
  onClose: () => void
  onSave: (id: string, dto: UpdateSupplierDto) => void | Promise<void>
  supplier: Supplier | null
}

export function SupplierDialog({
  isOpen,
  onClose,
  onSave,
  supplier
}: SupplierDialogProps) {
  const form = useForm<SupplierFormValues>({
    resolver: zodResolver(supplierSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      name: supplier?.name.value || '',
      phone: supplier?.phone.value || ''
    }
  })

  useEffect(() => {
    form.reset({
      name: supplier?.name.value || '',
      phone: supplier?.phone.value || ''
    })
  }, [supplier, form])

  if (!supplier) {
    return null
  }

  return (
    <FormShell
      variant="sheet"
      open={isOpen}
      onClose={onClose}
      form={form}
      onSubmit={(data) => {
        onSave(supplier.id, data)
        onClose()
      }}
      title="Editar fornecedor"
      description="Edite os detalhes do fornecedor selecionado."
      submitLabel="Salvar alterações"
      cancelLabel="Cancelar"
      sections={[
        {
          id: 'supplier',
          title: 'Dados do fornecedor',
          fields: ['name', 'phone'],
          content: <SupplierFields form={form} />
        }
      ]}
    />
  )
}
