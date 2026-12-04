import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadMessages } from '@/lib/i18n/load-messages'
import { ApiError } from '@/lib/api-client'
import { CatalogDialog, catalogSchema } from './catalog-dialog'
import { CatalogGallery, moveImage } from './catalog-gallery'
import { CatalogHealthReport } from './catalog-health'

const save = vi.fn()
vi.mock('@/hooks/use-product-model-catalog', async (original) => ({
  ...(await original<typeof import('@/hooks/use-product-model-catalog')>()),
  useSaveProductModelCatalog: () => ({ save })
}))
vi.mock('@/hooks/use-cloudinary-upload', () => ({
  useCloudinaryUpload: () => ({ upload: vi.fn(), loading: false })
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

async function withIntl(ui: React.ReactElement) {
  const messages = await loadMessages('pt')
  return render(
    <NextIntlClientProvider locale="pt" messages={messages as never}>
      {ui}
    </NextIntlClientProvider>
  )
}

const img = (n: number) => ({ url: `https://x/${n}.jpg` })

const model = (extra: Record<string, unknown> = {}) =>
  ({
    id: 'm1',
    name: { value: 'Anel' },
    slug: 'anel',
    publishedAt: null,
    isFeatured: false,
    sortOrder: 0,
    images: [],
    ...extra
  }) as never

beforeEach(() => {
  save.mockReset()
  // Radix (checkbox) mede o elemento com ResizeObserver, ausente no jsdom
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never
  Element.prototype.scrollIntoView = vi.fn()
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }) as never
})

describe('moveImage', () => {
  it('reordena e ignora limites', () => {
    expect(moveImage([1, 2, 3], 0, 1)).toEqual([2, 1, 3])
    expect(moveImage([1, 2, 3], 2, 0)).toEqual([3, 1, 2])
    expect(moveImage([1, 2, 3], 0, -1)).toEqual([1, 2, 3])
  })
})

describe('galeria', () => {
  it('desce a primeira foto e remove', async () => {
    const onChange = vi.fn()
    await withIntl(
      <CatalogGallery
        images={[img(1), img(2)]}
        onChange={onChange}
        onUpload={vi.fn()}
      />
    )
    fireEvent.click(screen.getByLabelText('Descer a foto 1'))
    expect(onChange).toHaveBeenCalledWith([img(2), img(1)])
    fireEvent.click(screen.getByLabelText('Remover a foto 2'))
    expect(onChange).toHaveBeenLastCalledWith([img(1)])
    expect(screen.getByLabelText('Subir a foto 1')).toBeDisabled()
  })

  it('bloqueia novas fotos no limite de 10', async () => {
    const images = Array.from({ length: 10 }, (_, i) => img(i))
    await withIntl(
      <CatalogGallery images={images} onChange={vi.fn()} onUpload={vi.fn()} />
    )
    expect(
      screen.getByRole('button', { name: 'Limite de 10 fotos atingido' })
    ).toBeDisabled()
  })

  it('anexa as URLs enviadas ao fim da galeria', async () => {
    const onChange = vi.fn()
    const onUpload = vi.fn().mockResolvedValue(['https://x/new.jpg'])
    await withIntl(
      <CatalogGallery
        images={[img(1)]}
        onChange={onChange}
        onUpload={onUpload}
      />
    )
    const file = new File(['a'], 'a.jpg', { type: 'image/jpeg' })
    fireEvent.change(screen.getByTestId('gallery-file-input'), {
      target: { files: [file] }
    })
    await waitFor(() => expect(onUpload).toHaveBeenCalledWith([file]))
    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith([
        img(1),
        { url: 'https://x/new.jpg' }
      ])
    )
  })
})

describe('esquema do formulário', () => {
  const schema = catalogSchema({
    needsPhoto: 'sem-foto',
    invalidOrder: 'ordem'
  })
  const base = { published: true, featured: false, sortOrder: '0', images: [] }

  it('publicar sem foto é bloqueado', () => {
    const r = schema.safeParse(base)
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]).toMatchObject({
      message: 'sem-foto',
      path: ['published']
    })
  })

  it('publicar com foto passa; despublicar sem foto passa', () => {
    expect(schema.safeParse({ ...base, images: [img(1)] }).success).toBe(true)
    expect(schema.safeParse({ ...base, published: false }).success).toBe(true)
  })

  it('rejeita ordem inválida e galeria acima de 10', () => {
    expect(
      schema.safeParse({ ...base, published: false, sortOrder: '-1' }).success
    ).toBe(false)
    expect(
      schema.safeParse({ ...base, published: false, sortOrder: '' }).success
    ).toBe(false)
    expect(
      schema.safeParse({
        ...base,
        images: Array.from({ length: 11 }, (_, i) => img(i))
      }).success
    ).toBe(false)
  })
})

describe('diálogo de catálogo', () => {
  it('sem foto: publicar fica desabilitado e explica o motivo', async () => {
    await withIntl(<CatalogDialog model={model()} isOpen onClose={vi.fn()} />)
    expect(
      screen.getByRole('checkbox', { name: /Publicado no catálogo/ })
    ).toBeDisabled()
    expect(
      screen.getAllByText(
        'Para publicar, adicione ao menos uma foto na galeria.'
      ).length
    ).toBeGreaterThan(0)
    expect(screen.getByDisplayValue('anel')).toBeDisabled()
  })

  it('publicado com foto: salvar envia só o que mudou e mostra erro amigável do backend', async () => {
    save.mockRejectedValue(
      new ApiError('x', 400, { message: 'Publique somente com foto.' })
    )
    await withIntl(
      <CatalogDialog
        model={model({ images: [{ url: 'https://x/1.jpg', position: 0 }] })}
        isOpen
        onClose={vi.fn()}
      />
    )
    fireEvent.click(
      screen.getByRole('checkbox', { name: /Publicado no catálogo/ })
    )
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith('m1', { published: true })
    )
    expect(
      await screen.findByText('Publique somente com foto.')
    ).toBeInTheDocument()
  })
})

describe('saúde do catálogo', () => {
  it('lista os problemas e abre o modelo', async () => {
    const onOpenModel = vi.fn()
    await withIntl(
      <CatalogHealthReport
        health={{
          publishedCount: 3,
          issues: [
            { modelId: 'a', name: 'Anel', noPhoto: true, noStock: false },
            { modelId: 'b', name: 'Colar', noPhoto: false, noStock: true }
          ]
        }}
        onOpenModel={onOpenModel}
      />
    )
    expect(screen.getByText('Sem foto')).toBeInTheDocument()
    expect(screen.getByText('Sem peça disponível')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Corrigir' })[1])
    expect(onOpenModel).toHaveBeenCalledWith('b')
  })

  it('catálogo sem problemas mostra confirmação', async () => {
    await withIntl(
      <CatalogHealthReport
        health={{ publishedCount: 2, issues: [] }}
        onOpenModel={vi.fn()}
      />
    )
    expect(screen.getByText(/Catálogo saudável/)).toBeInTheDocument()
  })
})
