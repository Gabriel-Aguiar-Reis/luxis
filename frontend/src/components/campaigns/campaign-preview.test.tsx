import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadMessages } from '@/lib/i18n/load-messages'
import { emptyCampaignValues } from '@/lib/campaigns'
import { CampaignPreview } from './campaign-preview'

const createUrl = vi.fn()
vi.mock('@/api/campaigns/campaigns', () => ({
  createCampaignImageUploadUrl: (...a: unknown[]) => createUrl(...a)
}))
vi.mock('@/api/product-models/product-models', () => ({
  createProductModelImageUploadUrl: vi.fn()
}))
vi.mock('browser-image-compression', () => ({ default: vi.fn() }))
vi.mock('@/hooks/use-campaigns', () => ({
  useCampaignPalettes: () => ({
    data: [
      {
        key: 'padrao',
        label: 'Padrão',
        tokens: { primary: '#3c7170', secondary: '#cfe8e7' }
      },
      {
        key: 'natal',
        label: 'Natal',
        tokens: {
          primary: '#aa1122',
          secondary: '#bbccdd',
          primaryHover: '#880011'
        }
      }
    ]
  })
}))

const messages = await loadMessages('pt')
const PUBLIC =
  'https://cdn.example/campaigns/3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b.webp'
const IMG = { desktopImageUrl: PUBLIC, mobileImageUrl: PUBLIC }

beforeEach(() => {
  createUrl.mockReset().mockResolvedValue({
    status: 200,
    data: {
      url: 'https://b.s3.amazonaws.com',
      fields: { key: 'k' },
      key: 'k',
      publicUrl: PUBLIC,
      expiresAt: 1
    }
  })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 204 }))
})

function setup(
  over: Partial<ReturnType<typeof emptyCampaignValues>> = {},
  props: Partial<React.ComponentProps<typeof CampaignPreview>> = {}
) {
  return render(
    <NextIntlClientProvider locale="pt" messages={messages as never}>
      <CampaignPreview
        draft={{
          ...emptyCampaignValues(),
          title: 'Natal brilhante',
          subtitle: 'Presentes',
          ...over
        }}
        device="desktop"
        {...props}
      />
    </NextIntlClientProvider>
  )
}

describe('CampaignPreview', () => {
  it('reflete textos do rascunho e a paleta por variáveis do contêiner', () => {
    setup({ palette: 'natal', homeTitle: 'Home de Natal' })
    expect(
      screen.getByRole('heading', { level: 1, name: 'Natal brilhante' })
    ).toBeInTheDocument()
    expect(screen.getByText('Presentes')).toBeInTheDocument()
    expect(screen.getByText('Home de Natal')).toBeInTheDocument()
    const root = screen.getByTestId('campaign-preview')
    expect(root.style.getPropertyValue('--color-site-primary')).toBe('#aa1122')
    expect(root.style.getPropertyValue('--color-site-primary-hover')).toBe(
      '#880011'
    )
  })

  it('campos vazios da home mostram o padrão', () => {
    setup()
    expect(
      screen.getByText('Semijoias para o seu brilho de todo dia')
    ).toBeInTheDocument()
  })

  it('celular usa o recorte retrato do banner; desktop, o largo', () => {
    const desktop = setup({ headerMode: 'BANNER', ...IMG })
    expect(
      desktop.container.querySelector('.aspect-\\[3\\/1\\]')
    ).not.toBeNull()
    desktop.unmount()
    const mobile = setup({ headerMode: 'BANNER', ...IMG }, { device: 'mobile' })
    expect(mobile.container.querySelector('.aspect-\\[4\\/5\\]')).not.toBeNull()
  })

  it('HERO à direita põe a imagem por último no desktop', () => {
    const { container } = setup({
      headerMode: 'HERO',
      heroSide: 'RIGHT',
      ...IMG
    })
    expect(container.querySelector('.order-last')).not.toBeNull()
  })

  it('soltar um arquivo sobre a imagem do cabeçalho envia e informa o campo', async () => {
    const onImageDrop = vi.fn()
    setup({ headerMode: 'BANNER', ...IMG }, { onImageDrop })
    await act(async () => {
      fireEvent.drop(screen.getByTestId('drop-desktopImageUrl'), {
        dataTransfer: {
          files: [new File(['x'], 'a.webp', { type: 'image/webp' })]
        }
      })
    })
    await waitFor(() =>
      expect(onImageDrop).toHaveBeenCalledWith('desktopImageUrl', PUBLIC)
    )
    expect(createUrl).toHaveBeenCalledWith({ contentType: 'image/webp' })
  })

  it('soltar sobre a imagem da home atualiza o campo da home do aparelho', async () => {
    const onImageDrop = vi.fn()
    setup({}, { onImageDrop, device: 'mobile' })
    await act(async () => {
      fireEvent.drop(screen.getByTestId('drop-homeMobileImageUrl'), {
        dataTransfer: {
          files: [new File(['x'], 'a.webp', { type: 'image/webp' })]
        }
      })
    })
    await waitFor(() =>
      expect(onImageDrop).toHaveBeenCalledWith('homeMobileImageUrl', PUBLIC)
    )
  })

  it('tipo inválido: erro sobre a área e nenhuma rede', async () => {
    const onImageDrop = vi.fn()
    setup({ headerMode: 'BANNER', ...IMG }, { onImageDrop })
    await act(async () => {
      fireEvent.drop(screen.getByTestId('drop-desktopImageUrl'), {
        dataTransfer: {
          files: [new File(['x'], 'a.gif', { type: 'image/gif' })]
        }
      })
    })
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(createUrl).not.toHaveBeenCalled()
    expect(onImageDrop).not.toHaveBeenCalled()
  })
})

describe('paridade de classes com o CampaignHeader do site', () => {
  const root = join(__dirname, '../../../..')
  const siteSource = readFileSync(
    join(root, 'site/src/components/campaign/CampaignHeader.tsx'),
    'utf8'
  )
  // Sem o prefixo de breakpoint: o previewer escolhe a variante pelo aparelho.
  const siteTokens = new Set(
    (siteSource.match(/[^\s"'`{}]+/g) ?? []).map((t) =>
      t.replace(/^(sm|lg):/, '')
    )
  )
  const keys = [
    'aspect-[4/5]',
    'aspect-[3/1]',
    'aspect-[4/3]',
    'order-last',
    'grid',
    'items-center',
    'gap-8',
    'object-cover',
    'inset-0',
    'overflow-hidden',
    'rounded-lg',
    'text-4xl',
    'text-5xl',
    'font-semibold',
    'max-w-prose',
    'text-lg',
    'py-12',
    'py-24',
    'py-8',
    'py-16'
  ]

  it('as classes-chave existem no site e no previewer (nos três modos e nos dois aparelhos)', () => {
    const seen = new Set<string>()
    const collect = (c: HTMLElement) =>
      c.querySelectorAll('[class]').forEach((el) =>
        el
          .getAttribute('class')
          ?.split(/\s+/)
          .forEach((k) => seen.add(k))
      )
    for (const device of ['desktop', 'mobile'] as const) {
      for (const over of [
        { headerMode: 'TEXT' as const },
        { headerMode: 'BANNER' as const, ...IMG },
        { headerMode: 'HERO' as const, heroSide: 'RIGHT' as const, ...IMG }
      ]) {
        const { container, unmount } = setup(over, { device })
        collect(container)
        unmount()
      }
    }
    for (const key of keys) {
      expect(siteTokens.has(key), `site: ${key}`).toBe(true)
      expect(seen.has(key), `previewer: ${key}`).toBe(true)
    }
  })
})
