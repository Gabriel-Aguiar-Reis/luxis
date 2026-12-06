import {
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/api-client'
import { loadMessages } from '@/lib/i18n/load-messages'
import { promotionFixture } from './fixtures'
import { PromotionFormDialog } from './promotion-form-dialog'

vi.mock('@/hooks/use-product-models', () => ({
  useGetModels: () => ({
    data: [
      {
        id: 'm1',
        name: { value: 'Brinco Lua' },
        categoryId: 'c1',
        suggestedPrice: { value: '240.00' },
        status: 'ACTIVE'
      }
    ],
    isLoading: false
  })
}))
vi.mock('@/hooks/use-categories', () => ({
  useGetCategories: () => ({
    data: [{ id: 'c1', name: { value: 'Brincos' }, status: 'ACTIVE' }],
    isLoading: false
  })
}))

const messages = await loadMessages('pt')

const scheduled = () =>
  promotionFixture({
    status: 'SCHEDULED',
    startsAt: '2099-01-10T10:00:00.000Z',
    endsAt: '2099-01-20T10:00:00.000Z'
  })

function setup(
  props: Partial<React.ComponentProps<typeof PromotionFormDialog>> = {}
) {
  const onSubmit = vi.fn().mockResolvedValue(undefined)
  render(
    <NextIntlClientProvider locale="pt" messages={messages as never}>
      <PromotionFormDialog
        open
        onClose={vi.fn()}
        onSubmit={onSubmit}
        {...props}
      />
    </NextIntlClientProvider>
  )
  return { onSubmit }
}

const radio = (name: string) => screen.getByRole('radio', { name })

describe('PromotionFormDialog', () => {
  it('trocar o alvo mostra/esconde preço fixo e limite conforme a regra', () => {
    setup({ promotion: scheduled() })
    // modelo: preço fixo e limite
    expect(screen.getByLabelText(/Preço fixo \(R\$\)/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Limite de unidades/)).toBeInTheDocument()
    expect(radio('Preço fixo')).toBeInTheDocument()
    // categoria: só percentual e sem limite
    fireEvent.click(radio('Categoria'))
    expect(screen.queryByLabelText(/Limite de unidades/)).toBeNull()
    expect(screen.queryByLabelText(/Preço fixo \(R\$\)/)).toBeNull()
    expect(screen.getByLabelText(/Desconto \(%\)/)).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Preço fixo' })).toBeNull()
    // catálogo todo: mesma regra
    fireEvent.click(radio('Catálogo todo'))
    expect(screen.queryByLabelText(/Limite de unidades/)).toBeNull()
    expect(screen.getByLabelText(/Desconto \(%\)/)).toBeInTheDocument()
  })

  it('prévia do preço final de um modelo escolhido, da regra do servidor', () => {
    setup({ promotion: scheduled() })
    const preview = screen.getByTestId('price-preview')
    expect(preview.textContent).toMatch(/240,00/)
    expect(preview.textContent).toMatch(/160,00/)
    fireEvent.change(screen.getByLabelText(/Preço fixo \(R\$\)/), {
      target: { value: '300' }
    })
    expect(screen.getByTestId('price-preview')).toHaveTextContent(/sem efeito/i)
  })

  it('percentual: desconto arredondado para baixo na prévia', () => {
    setup({
      promotion: promotionFixture({
        ...scheduled(),
        kind: 'PERCENT_OFF',
        targets: [
          { ...scheduled().targets[0], value: '33.33', basePrice: '100.00' }
        ]
      })
    })
    expect(screen.getByTestId('price-preview').textContent).toMatch(/160,01/)
  })

  it('percentual de 100 é recusado no formulário, 99,99 passa', async () => {
    const { onSubmit } = setup({
      promotion: promotionFixture({
        ...scheduled(),
        kind: 'PERCENT_OFF',
        targets: [
          { ...scheduled().targets[0], value: '100', basePrice: '100.00' }
        ]
      })
    })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(
      await screen.findByText(
        'O desconto deve ser maior que 0 e menor que 100.'
      )
    ).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText(/Desconto/), {
      target: { value: '99.99' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
  })

  it('erro 400 do servidor aparece no formulário', async () => {
    const { onSubmit } = setup({ promotion: scheduled() })
    onSubmit.mockRejectedValueOnce(
      new ApiError('Bad Request', 400, {
        message: 'O preço fixo deve ser menor que o preço atual do modelo.'
      })
    )
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(
      await screen.findByText(
        'O preço fixo deve ser menor que o preço atual do modelo.'
      )
    ).toBeInTheDocument()
  })

  it('envia os valores validados', async () => {
    const { onSubmit } = setup({ promotion: scheduled() })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0].name).toBe('Natal')
  })

  it('promoção iniciada trava alvo e valor, mostra o aviso e mantém limite e fim', () => {
    setup({ promotion: promotionFixture() })
    expect(screen.getByText(/Promoção já iniciada/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Preço fixo \(R\$\)/)).toBeDisabled()
    expect(screen.getByLabelText(/Limite de unidades/)).toBeEnabled()
    expect(screen.getByLabelText(/^Nome/)).toBeEnabled()
    expect(screen.getByLabelText(/^Fim/)).toBeEnabled()
    expect(screen.getByLabelText(/^Início/)).toBeDisabled()
    expect(radio('Categoria')).toBeDisabled()
    expect(screen.queryByRole('button', { name: /Adicionar alvo/ })).toBeNull()
  })

  it('encerrada à mão só aceita o nome', () => {
    setup({
      promotion: promotionFixture({
        status: 'ENDED',
        endedAt: '2026-12-05T00:00:00Z'
      })
    })
    expect(screen.getByText(/Promoção encerrada/)).toBeInTheDocument()
    expect(screen.getByLabelText(/^Nome/)).toBeEnabled()
    expect(screen.getByLabelText(/^Fim/)).toBeDisabled()
    expect(screen.getByLabelText(/Limite de unidades/)).toBeDisabled()
  })

  it('rascunho de duplicata abre preenchido e sem datas, e salva como nova', async () => {
    const { onSubmit } = setup({
      draft: {
        name: 'Natal (cópia)',
        kind: 'FIXED_PRICE',
        startsAt: null,
        endsAt: null,
        targets: [
          {
            productModelId: 'm1',
            categoryId: null,
            value: '160.00',
            unitLimit: null
          }
        ]
      }
    })
    expect(screen.getByLabelText(/^Nome/)).toHaveValue('Natal (cópia)')
    expect(screen.getByLabelText(/^Início/)).toHaveValue('')
    fireEvent.click(screen.getByRole('button', { name: 'Criar promoção' }))
    // datas vazias: o formulário pede antes de enviar
    expect(await screen.findAllByText(/Informe/)).not.toHaveLength(0)
    expect(onSubmit).not.toHaveBeenCalled()
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByLabelText(/^Início/)).toBeInTheDocument()
  })
})
