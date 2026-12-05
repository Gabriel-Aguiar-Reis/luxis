import { LeadAssignedBy } from '@/modules/lead/domain/enums/lead-assigned-by.enum'
import { LeadStatus } from '@/modules/lead/domain/enums/lead-status.enum'
import {
  generateLeadCode,
  LEAD_CODE_ALPHABET
} from '@/modules/lead/domain/services/lead-code'
import {
  canTransition,
  isHandledStatus
} from '@/modules/lead/domain/services/lead-status'
import {
  RouteCandidate,
  pickReseller
} from '@/modules/lead/domain/services/lead-routing'
import {
  buildWaUrl,
  normalizeWhatsapp
} from '@/modules/lead/domain/services/lead-whatsapp'

const cand = (
  id: string,
  distanceKm: number,
  lastLeadAt: Date | null = null
): RouteCandidate => ({ id, distanceKm, lastLeadAt, phone: '11987654321' })

describe('pickReseller (função pura de escolha)', () => {
  it('sem candidata devolve null', () => {
    expect(pickReseller([], 1)).toBeNull()
  })

  it('a mais próxima ganha quando fora da faixa de empate', () => {
    const r = pickReseller([cand('b', 12), cand('a', 5)], 1)
    expect(r?.candidate.id).toBe('a')
    expect(r?.assignedBy).toBe(LeadAssignedBy.NEAREST)
  })

  it('empate dentro da faixa: menor last_lead_at (recebeu há mais tempo)', () => {
    const r = pickReseller(
      [
        cand('a', 5, new Date('2026-12-05T10:00:00Z')),
        cand('b', 5.8, new Date('2026-12-04T10:00:00Z'))
      ],
      1
    )
    expect(r?.candidate.id).toBe('b')
    expect(r?.assignedBy).toBe(LeadAssignedBy.ROUND_ROBIN)
  })

  it('last_lead_at nulo vem primeiro', () => {
    const r = pickReseller(
      [cand('a', 5, new Date('2020-01-01T00:00:00Z')), cand('b', 5.5, null)],
      1
    )
    expect(r?.candidate.id).toBe('b')
  })

  it('persistindo o empate, menor id', () => {
    const r = pickReseller([cand('z', 5, null), cand('m', 5, null)], 1)
    expect(r?.candidate.id).toBe('m')
  })

  it('quem está além da faixa não entra no desempate, mesmo sem nunca ter recebido', () => {
    const r = pickReseller(
      [cand('a', 5, new Date('2026-12-05T10:00:00Z')), cand('b', 6.5, null)],
      1
    )
    expect(r?.candidate.id).toBe('a')
    expect(r?.assignedBy).toBe(LeadAssignedBy.NEAREST)
  })

  it('a borda da faixa conta (diferença igual à faixa)', () => {
    const r = pickReseller([cand('a', 5, new Date()), cand('b', 6, null)], 1)
    expect(r?.candidate.id).toBe('b')
  })

  it('faixa 0 só empata distâncias idênticas', () => {
    expect(
      pickReseller([cand('a', 5, new Date()), cand('b', 5.01, null)], 0)
        ?.candidate.id
    ).toBe('a')
  })

  it('não altera o vetor recebido', () => {
    const input = [cand('b', 12), cand('a', 5)]
    pickReseller(input, 1)
    expect(input.map((c) => c.id)).toEqual(['b', 'a'])
  })
})

describe('generateLeadCode', () => {
  it('6 caracteres do alfabeto sem ambíguos', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateLeadCode()
      expect(code).toHaveLength(6)
      expect(code).toMatch(/^[A-HJ-KM-NP-Z2-9]{6}$/)
    }
  })

  it('alfabeto não tem 0, O, 1, I nem L', () => {
    for (const ch of ['0', 'O', '1', 'I', 'L']) {
      expect(LEAD_CODE_ALPHABET).not.toContain(ch)
    }
  })

  it('usa o sorteador injetado', () => {
    const code = generateLeadCode(() => 0)
    expect(code).toBe(LEAD_CODE_ALPHABET[0].repeat(6))
  })
})

describe('normalizeWhatsapp', () => {
  it.each([
    ['(11) 98765-4321', '5511987654321'],
    ['11987654321', '5511987654321'],
    ['1134567890', '551134567890'],
    ['+55 11 98765-4321', '5511987654321'],
    ['5511987654321', '5511987654321'],
    ['551134567890', '551134567890']
  ])('%s vira %s', (input, expected) => {
    expect(normalizeWhatsapp(input)).toBe(expected)
  })

  it.each([
    '',
    '123',
    'abc',
    '12345678901234',
    '4411987654321',
    null,
    undefined
  ])('inválido (%s) devolve null', (input) => {
    expect(normalizeWhatsapp(input as string)).toBeNull()
  })
})

describe('buildWaUrl', () => {
  it('monta wa.me com mensagem codificada com nome da peça e código', () => {
    const url = buildWaUrl('5511987654321', 'Brinco Ouro & Pérola', 'AB23CD')
    expect(url.startsWith('https://wa.me/5511987654321?text=')).toBe(true)
    const text = decodeURIComponent(url.split('?text=')[1])
    expect(text).toBe(
      'Olá! Tenho interesse na peça *Brinco Ouro & Pérola* (código AB23CD). Pedido feito pelo site.'
    )
    // o "&" do nome não pode quebrar a query
    expect(url.split('?')).toHaveLength(2)
    expect(url).not.toContain(' ')
  })
})

describe('transições de status', () => {
  it('NEW → CONTACTED → SOLD/LOST', () => {
    expect(canTransition(LeadStatus.NEW, LeadStatus.CONTACTED)).toBe(true)
    expect(canTransition(LeadStatus.CONTACTED, LeadStatus.SOLD)).toBe(true)
    expect(canTransition(LeadStatus.CONTACTED, LeadStatus.LOST)).toBe(true)
  })

  it.each([
    [LeadStatus.NEW, LeadStatus.SOLD],
    [LeadStatus.NEW, LeadStatus.LOST],
    [LeadStatus.NEW, LeadStatus.EXPIRED],
    [LeadStatus.NEW, LeadStatus.NEW],
    [LeadStatus.CONTACTED, LeadStatus.NEW],
    [LeadStatus.CONTACTED, LeadStatus.EXPIRED],
    [LeadStatus.SOLD, LeadStatus.CONTACTED],
    [LeadStatus.LOST, LeadStatus.CONTACTED],
    [LeadStatus.EXPIRED, LeadStatus.CONTACTED]
  ])('%s → %s é inválida', (from, to) => {
    expect(canTransition(from, to)).toBe(false)
  })

  it('só CONTACTED e SOLD contam como lead atendido', () => {
    expect(isHandledStatus(LeadStatus.CONTACTED)).toBe(true)
    expect(isHandledStatus(LeadStatus.SOLD)).toBe(true)
    expect(isHandledStatus(LeadStatus.LOST)).toBe(false)
    expect(isHandledStatus(LeadStatus.NEW)).toBe(false)
  })
})
