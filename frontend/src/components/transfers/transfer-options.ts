import type { GetInventoryByIdReturn } from '@/lib/api-types'
import { type ComboboxOption, readValue } from '@/components/form'

/** Peças de um estoque como opções: serial em cima, modelo embaixo. */
export function inventoryProductOptions(
  inventory: GetInventoryByIdReturn | undefined
): ComboboxOption[] {
  if (!inventory?.products) return []
  const modelMap = new Map(
    (inventory.productModels ?? []).map((model) => [model.id, model])
  )
  return inventory.products.map((product) => {
    const modelName = readValue(modelMap.get(product.modelId)?.name)
    return {
      value: product.id,
      label: readValue(product.serialNumber) || product.id,
      description: modelName || undefined
    }
  })
}
