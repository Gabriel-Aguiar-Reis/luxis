import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/api-client'
import { loadMessages } from '@/lib/i18n/load-messages'
import { campaignFixture } from './fixtures'
import { CampaignFormDialog } from './campaign-form-dialog'

vi.mock('@/hooks/use-campaigns', async (orig) => ({
  ...(await orig<typeof import('@/hooks/use-campaigns')>()),
  useCampaignPalettes: () => ({
    isLoading: false,
    data: [{ key: 'natal', label: 'Natal', tokens: {} }]
  })
}))
// Dropzone simplificada: um botão por campo que "solta" uma imagem.
vi.mock('./image-dropzone', () => ({
  ImageDropzone: (p: {
    label: string
    value: unknown
    onChange: (v: unknown) => void
  }) => (
    <button
      type="button"
      data-has-image={p.value ? 'yes' : 'no'}
      onClick={() =>
        p.onChange({
          url: `https://cdn.example/campaigns/3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b.webp`,
          focusX: 10,
          focusY: 90
        })
      }
    >
      {`Soltar ${p.label}`}
    </button>
  )
}))

const messages = await loadMessages('pt')

function setup(
  props: Partial<React.ComponentProps<typeof CampaignFormDialog>> = {}
) {
  const onSubmit = vi.fn().mockResolvedValue(undefined)
  render(
    <NextIntlClientProvider locale="pt" messages={messages as never}>
      <CampaignFormDialog
        open
        onClose={vi.fn()}
        onSubmit={onSubmit}
        {...props}
      />
    </NextIntlClientProvider>
  )
  return { onSubmit }
}

const fill = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = () =>
  fireEvent.click(screen.getByRole('button', { name: /Criar campanha|Salvar/ }))

function fillBasics() {
  fill(/^Nome/, 'Natal 2026')
  fill(/^Início/, '2026-12-01T10:00')
  fill(/^Fim/, '2026-12-26T10:00')
}

describe('CampaignFormDialog', () => {
  it('TEXT exige o título', async () => {
    const { onSubmit } = setup()
    fillBasics()
    submit()
    expect(
      await screen.findByText('Informe o título do cabeçalho.')
    ).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('TEXT com título envia os valores', async () => {
    const { onSubmit } = setup()
    fillBasics()
    fill(/^Título do cabeçalho/, 'Natal brilhante')
    submit()
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      name: 'Natal 2026',
      headerMode: 'TEXT',
      title: 'Natal brilhante',
      palette: 'padrao'
    })
  })

  it('BANNER exige as duas imagens', async () => {
    const { onSubmit } = setup()
    fillBasics()
    fireEvent.click(screen.getByRole('radio', { name: 'Banner' }))
    submit()
    expect(
      await screen.findAllByText(
        /exige a imagem de desktop e a de celular|duas imagens/i
      )
    ).not.toHaveLength(0)
    expect(onSubmit).not.toHaveBeenCalled()
    // Só uma das imagens não basta.
    fireEvent.click(
      screen.getByRole('button', { name: /Soltar Imagem do desktop/ })
    )
    submit()
    // Dá tempo da validação assíncrona terminar antes de afirmar que não enviou.
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.getAllByText(/duas imagens/).length).toBeGreaterThan(0)
    expect(onSubmit).not.toHaveBeenCalled()
    fireEvent.click(
      screen.getByRole('button', { name: /Soltar Imagem do celular/ })
    )
    submit()
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      headerMode: 'BANNER',
      desktopFocusX: 10,
      desktopFocusY: 90
    })
  })

  it('HERO mostra o lado da imagem e exige a escolha', async () => {
    const { onSubmit } = setup()
    fillBasics()
    expect(screen.queryByRole('radio', { name: 'Esquerda' })).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'Hero' }))
    expect(screen.getByRole('radio', { name: 'Esquerda' })).toBeInTheDocument()
    submit()
    expect(
      await screen.findByText(/Escolha o lado da imagem/)
    ).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('radio', { name: 'Direita' }))
    submit()
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      headerMode: 'HERO',
      heroSide: 'RIGHT'
    })
  })

  it('o fim deve vir depois do início', async () => {
    const { onSubmit } = setup()
    fill(/^Nome/, 'X')
    fill(/^Início/, '2026-12-10T10:00')
    fill(/^Fim/, '2026-12-01T10:00')
    fill(/^Título do cabeçalho/, 'X')
    submit()
    expect(await screen.findByText(/depois do início/)).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('mostra o erro de sobreposição do servidor com o nome da campanha', async () => {
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiError('conflito', 409, {
        message: 'A janela cruza a da campanha "Black Friday".'
      })
    )
    setup({ onSubmit })
    fillBasics()
    fill(/^Título do cabeçalho/, 'Natal')
    submit()
    expect(await screen.findByText(/Black Friday/)).toBeInTheDocument()
  })

  it('edição abre preenchida', () => {
    setup({ campaign: campaignFixture() })
    expect((screen.getByLabelText(/^Nome/) as HTMLInputElement).value).toBe(
      'Natal Preciosas'
    )
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeInTheDocument()
  })
})
