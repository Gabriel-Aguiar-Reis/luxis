import { describe, expect, it } from 'vitest'
import imageLoader from './image-loader'

const id = '0a1b2c3d-0000-4000-8000-000000000001'
const base = `https://d111.cloudfront.net/product-models/${id}`
const campaign = `http://localhost:4010/media/files/campaigns/${id}`

describe('imageLoader', () => {
  it.each([
    [256, `${base}-thumb.jpg`],
    [480, `${base}-thumb.jpg`],
    [481, `${base}-medium.jpg`],
    [960, `${base}-medium.jpg`],
    [961, `${base}.png`],
    [2400, `${base}.png`]
  ])('largura %i', (width, esperado) => {
    expect(imageLoader({ src: `${base}.png`, width })).toBe(esperado)
  })

  it.each(['jpg', 'webp'])(
    'troca a extensão %s pela variante em JPEG',
    (ext) => {
      expect(imageLoader({ src: `${base}.${ext}`, width: 320 })).toBe(
        `${base}-thumb.jpg`
      )
    }
  )

  it.each([
    [480, `${campaign}-thumb.jpg`],
    [960, `${campaign}-medium.jpg`],
    [1600, `${campaign}.jpg`]
  ])('vale para campaigns/ na largura %i', (width, esperado) => {
    expect(imageLoader({ src: `${campaign}.jpg`, width })).toBe(esperado)
  })

  it.each([
    '/brand/avatar.webp',
    'https://picsum.photos/600/800',
    `${base}-thumb.jpg`,
    `${base}.png?x=1`,
    `https://d111.cloudfront.net/outros/${id}.jpg`,
    'https://d111.cloudfront.net/product-models/foto.jpg'
  ])('não mexe em %s', (src) => {
    expect(imageLoader({ src, width: 320 })).toBe(src)
  })
})
