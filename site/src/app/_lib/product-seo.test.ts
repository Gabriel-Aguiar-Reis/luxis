import { describe, expect, it } from 'vitest'
import type { PublicCatalogItemDto } from '@/api/model'
import {
  buildProductJsonLd,
  buildProductWhatsappMessage,
  serializeJsonLd
} from './product-seo'

const item: PublicCatalogItemDto = {
  slug: 'colar-estrela',
  name: 'Colar Estrela',
  description: 'Banhado a ouro.',
  price: '89.90',
  category: { id: 'c1', name: 'Colares' },
  images: [
    { url: 'https://res.cloudinary.com/demo/a.jpg', alt: 'Colar' },
    { url: 'https://res.cloudinary.com/demo/b.jpg', alt: 'Colar 2' }
  ],
  available: true,
  featured: false,
  promotion: null
}

describe('buildProductJsonLd', () => {
  it('monta o Product com oferta em BRL', () => {
    const ld = buildProductJsonLd(
      item,
      'https://s.com.br/catalogo/colar-estrela'
    )
    expect(ld).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'Colar Estrela',
      description: 'Banhado a ouro.',
      image: [
        'https://res.cloudinary.com/demo/a.jpg',
        'https://res.cloudinary.com/demo/b.jpg'
      ],
      offers: {
        '@type': 'Offer',
        price: '89.90',
        priceCurrency: 'BRL',
        availability: 'https://schema.org/InStock',
        url: 'https://s.com.br/catalogo/colar-estrela'
      }
    })
  })
  it('omite descricao e imagem quando ausentes', () => {
    const ld = buildProductJsonLd(
      { ...item, description: null, images: [] },
      'https://s.com.br/x'
    )
    expect(ld).not.toHaveProperty('description')
    expect(ld).not.toHaveProperty('image')
  })
})

describe('serializeJsonLd', () => {
  it('escapa </script> e separadores de linha', () => {
    const name = '</script><script>alert(1)</script> '
    const out = serializeJsonLd({ name })
    expect(out).not.toContain('</script>')
    expect(out).not.toContain('<')
    expect(out).not.toContain(' ')
    expect(JSON.parse(out).name).toBe(name)
  })
})

describe('buildProductWhatsappMessage', () => {
  it('traz o nome da peca e o link da pagina', () => {
    const msg = buildProductWhatsappMessage('Colar Estrela', 'https://s.com/p')
    expect(msg).toContain('Colar Estrela')
    expect(msg).toContain('https://s.com/p')
  })
})
