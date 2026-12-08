// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { PublicCampaignDto } from '@/api/model'
import { renderIntl } from '@/components/test-utils'
import { CampaignHeader, safeCampaignImageUrl } from './CampaignHeader'

afterEach(cleanup)

const ID = '3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b'
const ID2 = '4f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b'
const desktop = {
  url: `http://localhost:4010/campaigns/${ID}.webp`,
  focusX: 30,
  focusY: 70
}
const mobile = {
  url: `http://localhost:4010/campaigns/${ID2}.webp`,
  focusX: 50,
  focusY: 20
}

const base: PublicCampaignDto = {
  slug: 'natal',
  name: 'Natal Preciosas',
  headerMode: 'TEXT',
  heroSide: null,
  title: 'Natal brilhante',
  subtitle: 'Presentes que ficam',
  buttonLabel: null,
  desktopImage: null,
  mobileImage: null,
  home: { title: null, text: null, desktopImage: null, mobileImage: null },
  theme: {},
  endsAt: '2026-12-26T00:00:00.000Z'
}

const view = (c: Partial<PublicCampaignDto>) =>
  renderIntl(
    <CampaignHeader
      campaign={{ ...base, ...c }}
      fallbackTitle="Catálogo"
      fallbackLead="Escolha sua semijoia"
    />
  )

describe('safeCampaignImageUrl', () => {
  it('aceita só campaigns/<uuid>.<ext> em http(s)', () => {
    expect(safeCampaignImageUrl(desktop.url)).toBe(desktop.url)
    expect(
      safeCampaignImageUrl(`https://cdn.x.com/media/campaigns/${ID}.jpg`)
    ).toBe(`https://cdn.x.com/media/campaigns/${ID}.jpg`)
  })
  it('recusa o resto', () => {
    for (const bad of [
      'javascript:alert(1)',
      'data:image/png;base64,AAAA',
      `https://x.com/product-models/${ID}.webp`,
      `https://x.com/campaigns/${ID}.svg`,
      `https://x.com/campaigns/../${ID}.webp`,
      `https://x.com/campaigns/abc.webp`,
      'not a url',
      ''
    ]) {
      expect(safeCampaignImageUrl(bad)).toBeNull()
    }
    expect(safeCampaignImageUrl(null)).toBeNull()
  })
})

describe('CampaignHeader', () => {
  it('TEXT: título, frase e h1 único', () => {
    view({})
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Natal brilhante' })
    ).toBeTruthy()
    expect(screen.getByText('Presentes que ficam')).toBeTruthy()
  })

  it('TEXT sem título/frase usa os do fallback', () => {
    view({ title: null, subtitle: null })
    expect(
      screen.getByRole('heading', { level: 1, name: 'Catálogo' })
    ).toBeTruthy()
    expect(screen.getByText('Escolha sua semijoia')).toBeTruthy()
  })

  it('botão opcional leva ao catálogo da campanha', () => {
    view({ buttonLabel: 'Ver ofertas' })
    expect(
      screen.getByRole('link', { name: 'Ver ofertas' }).getAttribute('href')
    ).toBe('/catalogo?campanha=natal')
  })

  it('sem buttonLabel não há botão', () => {
    view({})
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('BANNER: <picture> com as duas imagens, nome acessível e sem texto do sistema', () => {
    const { container } = view({
      headerMode: 'BANNER',
      desktopImage: desktop,
      mobileImage: mobile
    })
    const picture = container.querySelector('picture')
    expect(picture).not.toBeNull()
    expect(picture?.querySelector('source')).not.toBeNull()
    expect(
      container.querySelector('[aria-label="Natal Preciosas"]')
    ).not.toBeNull()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.queryByText('Presentes que ficam')).toBeNull()
    expect(screen.queryByText('Escolha sua semijoia')).toBeNull()
  })

  it('BANNER com só uma imagem usa a mesma nos dois tamanhos', () => {
    const { container } = view({ headerMode: 'BANNER', desktopImage: desktop })
    expect(container.querySelector('picture img')).not.toBeNull()
  })

  it('BANNER sem imagem cai no modo texto', () => {
    const { container } = view({ headerMode: 'BANNER' })
    expect(container.querySelector('picture')).toBeNull()
    expect(screen.getByText('Presentes que ficam')).toBeTruthy()
  })

  it('imagem com URL fora de campaigns/ é ignorada (cai no texto)', () => {
    const { container } = view({
      headerMode: 'BANNER',
      desktopImage: { ...desktop, url: 'https://evil.com/x.png' }
    })
    expect(container.querySelector('picture')).toBeNull()
    expect(container.querySelector('img')).toBeNull()
  })

  it.each([
    ['LEFT', false],
    ['RIGHT', true]
  ] as const)('HERO %s: imagem e texto, lado respeitado', (side, imageLast) => {
    const { container } = view({
      headerMode: 'HERO',
      heroSide: side,
      desktopImage: desktop,
      mobileImage: mobile
    })
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByText('Presentes que ficam')).toBeTruthy()
    const media = container.querySelector('[data-hero-media]')
    expect(media).not.toBeNull()
    expect(media?.className.includes('lg:order-last')).toBe(imageLast)
    expect(media?.querySelector('picture')).not.toBeNull()
  })

  it('HERO sem imagem cai no modo texto', () => {
    const { container } = view({ headerMode: 'HERO', heroSide: 'LEFT' })
    expect(container.querySelector('[data-hero-media]')).toBeNull()
    expect(screen.getByText('Presentes que ficam')).toBeTruthy()
  })
})
