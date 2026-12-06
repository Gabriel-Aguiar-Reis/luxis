import { fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it, vi } from 'vitest'
import { ResolveItemDialog } from '@/components/quality/resolve-item-dialog'
import pt from '@/messages/pt.json'
import type { QualityOccurrenceDto } from '@/api/model'

const occurrence = {
  id: 'o1',
  productId: 'p1',
  serialNumber: 'AN-001',
  modelName: 'Anel Solitário',
  supplierId: 's1',
  supplierName: 'Fornecedor A',
  reason: 'TARNISH',
  reasonNote: null,
  origin: 'LATER',
  status: 'OPEN',
  outcome: null,
  rebathCost: 0,
  refundAmount: null,
  unitCost: 40,
  supplierCost: 0,
  openedAt: '2026-10-01T00:00:00.000Z',
  closedAt: null,
  daysAtSupplier: 12
} as QualityOccurrenceDto

function setup() {
  const onSubmit = vi.fn()
  render(
    <NextIntlClientProvider locale="pt" messages={pt}>
      <ResolveItemDialog
        isOpen
        occurrence={occurrence}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    </NextIntlClientProvider>
  )
  return onSubmit
}

describe('ResolveItemDialog', () => {
  it('reembolso sem valor não envia e mostra o erro', () => {
    const onSubmit = setup()
    fireEvent.click(screen.getByRole('radio', { name: 'Reembolsada' }))
    fireEvent.click(screen.getByRole('button', { name: 'Registrar desfecho' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toMatch(
      /Informe o valor reembolsado/
    )
  })

  it('reembolso maior que o custo da peça é recusado', () => {
    const onSubmit = setup()
    fireEvent.click(screen.getByRole('radio', { name: 'Reembolsada' }))
    fireEvent.change(screen.getByLabelText(/Valor reembolsado/), {
      target: { value: '41' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Registrar desfecho' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toMatch(
      /não pode ser maior que o custo/
    )
  })

  it('reembolso dentro do custo envia o valor', () => {
    const onSubmit = setup()
    fireEvent.click(screen.getByRole('radio', { name: 'Reembolsada' }))
    fireEvent.change(screen.getByLabelText(/Valor reembolsado/), {
      target: { value: '30,5' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Registrar desfecho' }))
    expect(onSubmit).toHaveBeenCalledWith('o1', {
      outcome: 'REFUNDED',
      refundAmount: 30.5
    })
  })

  it('rebanho aceita custo opcional', () => {
    const onSubmit = setup()
    fireEvent.click(screen.getByRole('radio', { name: 'Rebanhada' }))
    fireEvent.click(screen.getByRole('button', { name: 'Registrar desfecho' }))
    expect(onSubmit).toHaveBeenCalledWith('o1', { outcome: 'REBATHED' })
  })
})
