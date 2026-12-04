import { describe, expect, it } from 'vitest'
import {
  centeredRect,
  computePopoverPosition,
  isRectVisible,
  scrollDeltaToReveal,
  spotlightRect,
  unionRect
} from './tour-geometry'

const desktop = { width: 1280, height: 800 }
const card = { width: 352, height: 200 }

describe('computePopoverPosition', () => {
  it('item da sidebar: abre à direita, centrado no item, com a seta no meio dele', () => {
    const target = { top: 300, left: 16, width: 224, height: 32 }
    const pos = computePopoverPosition({
      target,
      popover: card,
      viewport: desktop
    })
    expect(pos.placement).toBe('right')
    expect(pos.left).toBe(16 + 224 + 14)
    expect(pos.top).toBe(316 - 100)
    expect(pos.arrowOffset).toBe(100)
  })

  it('respeita o lado preferido quando cabe', () => {
    const target = { top: 60, left: 200, width: 900, height: 120 }
    const pos = computePopoverPosition({
      target,
      popover: card,
      viewport: desktop,
      preferred: 'bottom'
    })
    expect(pos.placement).toBe('bottom')
    expect(pos.top).toBe(60 + 120 + 14)
  })

  it('troca de lado quando o preferido não cabe', () => {
    const target = { top: 680, left: 400, width: 200, height: 40 }
    const pos = computePopoverPosition({
      target,
      popover: card,
      viewport: desktop,
      preferred: 'bottom'
    })
    expect(pos.placement).toBe('right')
    const below = computePopoverPosition({
      target: { top: 680, left: 0, width: 1280, height: 40 },
      popover: card,
      viewport: desktop,
      preferred: 'bottom'
    })
    expect(below.placement).toBe('top')
    expect(below.top).toBe(680 - 14 - 200)
  })

  it('nunca sai da tela: prende o cartão na margem', () => {
    const target = { top: 4, left: 1200, width: 70, height: 30 }
    const pos = computePopoverPosition({
      target,
      popover: card,
      viewport: desktop,
      preferred: 'bottom'
    })
    expect(pos.placement).toBe('bottom')
    expect(pos.left).toBe(1280 - 352 - 12)
    expect(pos.left + card.width).toBeLessThanOrEqual(1280 - 12)
    // A seta continua apontando para o alvo, dentro do cartão.
    expect(pos.arrowOffset).toBeLessThanOrEqual(352 - 18)
    expect(pos.arrowOffset).toBeGreaterThan(300)
  })

  it('sem espaço em nenhum lado: usa o maior e fica dentro da tela', () => {
    const small = { width: 400, height: 300 }
    const target = { top: 20, left: 20, width: 360, height: 260 }
    const pos = computePopoverPosition({
      target,
      popover: card,
      viewport: small
    })
    expect(pos.top).toBeGreaterThanOrEqual(12)
    expect(pos.left).toBeGreaterThanOrEqual(12)
  })
})

describe('spotlightRect', () => {
  it('dá folga em volta do alvo sem passar da borda', () => {
    expect(
      spotlightRect({ top: 100, left: 100, width: 50, height: 20 }, desktop)
    ).toEqual({ top: 94, left: 94, width: 62, height: 32 })
    const edge = spotlightRect(
      { top: 0, left: 0, width: 50, height: 20 },
      desktop
    )
    expect(edge.top).toBe(2)
    expect(edge.left).toBe(2)
  })

  it('recorte centrado tem tamanho zero (escurece a tela toda)', () => {
    expect(centeredRect(desktop)).toEqual({
      top: 400,
      left: 640,
      width: 0,
      height: 0
    })
  })
})

describe('isRectVisible', () => {
  it('rejeita alvo sem tamanho ou fora da tela (sidebar recolhida)', () => {
    expect(
      isRectVisible({ top: 10, left: 10, width: 0, height: 0 }, desktop)
    ).toBe(false)
    expect(
      isRectVisible({ top: 10, left: -260, width: 240, height: 32 }, desktop)
    ).toBe(false)
    expect(
      isRectVisible({ top: 10, left: 10, width: 10, height: 10 }, desktop)
    ).toBe(true)
  })
})

describe('scrollDeltaToReveal', () => {
  const phone = { width: 390, height: 844 }
  it('rola para o alvo sair de baixo do bottom sheet', () => {
    const target = { top: 600, left: 0, width: 280, height: 44 }
    expect(scrollDeltaToReveal(target, phone, { bottomInset: 300 })).toBe(
      644 - (844 - 300 - 16)
    )
  })
  it('rola para cima quando o alvo está sob o cabeçalho', () => {
    expect(
      scrollDeltaToReveal({ top: 20, left: 0, width: 10, height: 10 }, phone)
    ).toBe(20 - 64)
  })
  it('não rola quando já está visível', () => {
    expect(
      scrollDeltaToReveal({ top: 200, left: 0, width: 10, height: 44 }, phone, {
        bottomInset: 300
      })
    ).toBe(0)
  })
})

describe('unionRect', () => {
  it('cobre os dois itens do menu', () => {
    expect(
      unionRect(
        { top: 400, left: 16, width: 224, height: 32 },
        { top: 432, left: 16, width: 224, height: 32 }
      )
    ).toEqual({ top: 400, left: 16, width: 224, height: 64 })
  })
})
