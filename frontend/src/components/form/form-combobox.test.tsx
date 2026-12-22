import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FormCombobox } from './form-combobox'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key
}))

describe('FormCombobox', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    )
    Element.prototype.scrollIntoView = vi.fn()
  })

  it('criar novo recebe o texto buscado', () => {
    const onSelect = vi.fn()
    render(
      <FormCombobox
        value=""
        onChange={vi.fn()}
        options={[{ value: 'c1', label: 'Brincos' }]}
        placeholder="Selecionar"
        searchPlaceholder="Buscar"
        createAction={{ label: 'Criar', onSelect }}
      />
    )
    fireEvent.click(screen.getByRole('combobox'))
    fireEvent.change(screen.getByPlaceholderText('Buscar'), {
      target: { value: ' Argola ' }
    })
    fireEvent.click(screen.getByText('Criar'))
    expect(onSelect).toHaveBeenCalledWith('Argola')
  })
})
