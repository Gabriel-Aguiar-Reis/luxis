import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Thumb } from './thumb'

describe('Thumb', () => {
  it('carrega sob demanda, decodifica fora da thread e reserva o espaço', () => {
    const { container } = render(<Thumb src="https://x/a.jpg" alt="Anel" />)
    const img = container.querySelector('img') as HTMLImageElement
    expect(img.getAttribute('src')).toBe('https://x/a.jpg')
    expect(img.alt).toBe('Anel')
    expect(img.getAttribute('loading')).toBe('lazy')
    expect(img.getAttribute('decoding')).toBe('async')
    expect(img.getAttribute('width')).toBe('96')
    expect(img.getAttribute('height')).toBe('96')
    expect(img.className).toContain('object-cover')
  })

  it('aceita largura/altura intrínsecas (3:4) e classes extras', () => {
    const { container } = render(
      <Thumb src="x" alt="" width={96} height={128} className="size-11" />
    )
    const img = container.querySelector('img') as HTMLImageElement
    expect(img.getAttribute('height')).toBe('128')
    expect(img.className).toContain('size-11')
  })
})
