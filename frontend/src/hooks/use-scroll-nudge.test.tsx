import { render } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useScrollNudge } from './use-scroll-nudge'

function Strip({ id = 'a' }: { id?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useScrollNudge(ref, `strip:${id}`)
  return (
    <div
      ref={ref}
      data-testid="strip"
      style={{ scrollSnapType: 'x mandatory' }}
    />
  )
}

function mockMedia(matches: (query: string) => boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: matches(query) }))
}

describe('useScrollNudge', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    sessionStorage.clear()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('em tela de toque desliga o snap durante a dica, rola e volta, e restaura o snap', () => {
    mockMedia((q) => q.includes('coarse'))
    // O efeito mede o overflow ao montar: as medidas precisam existir antes.
    const proto = HTMLElement.prototype
    vi.spyOn(proto, 'scrollWidth', 'get').mockReturnValue(800)
    vi.spyOn(proto, 'clientWidth', 'get').mockReturnValue(400)
    const scrollTo = vi.fn()
    proto.scrollTo = scrollTo as unknown as typeof proto.scrollTo

    const { getByTestId } = render(<Strip />)
    const el = getByTestId('strip')
    expect(el.style.scrollSnapType).toBe('x mandatory')

    vi.advanceTimersByTime(700)
    expect(el.style.scrollSnapType).toBe('none')
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 56, behavior: 'smooth' })

    vi.advanceTimersByTime(520)
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'smooth' })
    expect(sessionStorage.getItem('nudge:strip:a')).toBe('1')

    vi.advanceTimersByTime(520)
    expect(el.style.scrollSnapType).toBe('x mandatory')
  })

  it('tocar na faixa durante a dica cancela e devolve o snap', () => {
    mockMedia((q) => q.includes('coarse'))
    const proto = HTMLElement.prototype
    vi.spyOn(proto, 'scrollWidth', 'get').mockReturnValue(800)
    vi.spyOn(proto, 'clientWidth', 'get').mockReturnValue(400)
    proto.scrollTo = vi.fn() as unknown as typeof proto.scrollTo

    const { getByTestId } = render(<Strip />)
    const el = getByTestId('strip')
    vi.advanceTimersByTime(700)
    expect(el.style.scrollSnapType).toBe('none')
    el.dispatchEvent(new Event('touchstart'))
    expect(el.style.scrollSnapType).toBe('x mandatory')
  })

  it('com mouse (sem toque) não faz nada', () => {
    mockMedia(() => false)
    const proto = HTMLElement.prototype
    vi.spyOn(proto, 'scrollWidth', 'get').mockReturnValue(800)
    vi.spyOn(proto, 'clientWidth', 'get').mockReturnValue(400)
    const scrollTo = vi.fn()
    proto.scrollTo = scrollTo as unknown as typeof proto.scrollTo
    render(<Strip />)
    vi.advanceTimersByTime(2000)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('uma vez por faixa e sessão: já feita, não repete', () => {
    mockMedia((q) => q.includes('coarse'))
    sessionStorage.setItem('nudge:strip:a', '1')
    const proto = HTMLElement.prototype
    vi.spyOn(proto, 'scrollWidth', 'get').mockReturnValue(800)
    vi.spyOn(proto, 'clientWidth', 'get').mockReturnValue(400)
    const scrollTo = vi.fn()
    proto.scrollTo = scrollTo as unknown as typeof proto.scrollTo
    render(<Strip />)
    vi.advanceTimersByTime(2000)
    expect(scrollTo).not.toHaveBeenCalled()
  })
})
