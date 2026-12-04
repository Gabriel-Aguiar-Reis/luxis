import { describe, expect, it } from 'vitest'
import {
  type AppNotification,
  attentionSignals,
  buildQuickAccess,
  computeAttentionCounts,
  countStalePieces,
  deriveNotifications,
  EMPTY_MARKS,
  isDismissed,
  isRead,
  markNotifications,
  parseMarks,
  pruneMarks,
  shortHash
} from '@/components/dashboard/attention'

const NOW = new Date('2026-12-04T12:00:00Z')
const ME = 'reseller-1'

const sale = (id: string, status: string, extra = {}) => ({
  id,
  status,
  customerName: `Cliente ${id}`,
  resellerName: 'Marina',
  saleDate: '2026-11-01',
  ...extra
})

describe('contagens e notificações com dados parciais do servidor', () => {
  it('usa statusCounts (exatos) mesmo com só parte dos itens carregada', () => {
    const counts = computeAttentionCounts(
      {
        sales: [{ id: 's1', status: 'PENDING' }],
        statusCounts: {
          sales: {
            PENDING: 40,
            INSTALLMENTS_OVERDUE: 3,
            INSTALLMENTS_PENDING: 7
          },
          shipments: { PENDING: 2, APPROVED: 5 },
          returns: { PENDING: 1, APPROVED: 2, PARTIALLY_ACCEPTED: 4 },
          transfers: { PENDING: 6 },
          users: { PENDING: 9 }
        },
        usersActive: 12,
        sizes: { customers: 300, batches: 8 }
      },
      { area: 'admin', canApproveUsers: true }
    )
    expect(counts).toMatchObject({
      salesPending: 40,
      salesOverdue: 3,
      salesOpenInstallments: 10,
      shipmentsPending: 2,
      shipmentsInTransit: 5,
      returnsPending: 1,
      returnsApproved: 6,
      transfersPending: 6,
      usersPending: 9,
      usersActive: 12,
      customers: 300,
      batches: 8
    })
  })

  it('mais de 3 em aberto vira grupo com o total do servidor, não o dos itens baixados', () => {
    const items = [1, 2, 3].map((n) => ({
      id: `s${n}`,
      status: 'PENDING',
      saleDate: `2026-11-0${n}`
    }))
    const list = deriveNotifications(
      { sales: items, statusCounts: { sales: { PENDING: 25 } } },
      { area: 'reseller', userId: ME, now: NOW }
    )
    const group = list.find((n) => n.kind === 'salePending')
    expect(group?.id).toBe('salePending:group')
    expect(group?.count).toBe(25)
    expect(group?.date).toBe('2026-11-01')
  })

  it('até 3 em aberto continuam individuais', () => {
    const list = deriveNotifications(
      {
        sales: [{ id: 's1', status: 'PENDING', customerName: 'Ana' }],
        statusCounts: { sales: { PENDING: 1 } }
      },
      { area: 'reseller', userId: ME, now: NOW }
    )
    expect(list.filter((n) => n.kind === 'salePending')).toHaveLength(1)
    expect(list[0].id).toBe('salePending:s1')
  })

  it('revendedora: parados e peças em mãos vêm prontos do servidor', () => {
    const counts = computeAttentionCounts(
      { staleStock: 4, piecesWithMe: 11 },
      { area: 'reseller', userId: ME, now: NOW }
    )
    expect(counts.staleStock).toBe(4)
    expect(counts.piecesWithMe).toBe(11)
    const list = deriveNotifications(
      { staleStock: 4 },
      { area: 'reseller', userId: ME, now: NOW }
    )
    expect(list.find((n) => n.kind === 'staleStock')?.count).toBe(4)
  })
})

describe('computeAttentionCounts', () => {
  it('conta pendências da administradora por status', () => {
    const counts = computeAttentionCounts(
      {
        sales: [
          sale('1', 'PENDING'),
          sale('2', 'INSTALLMENTS_OVERDUE'),
          sale('3', 'INSTALLMENTS_PENDING'),
          sale('4', 'CONFIRMED')
        ],
        shipments: [
          { id: 's1', status: 'PENDING' },
          { id: 's2', status: 'APPROVED' },
          { id: 's3', status: 'DELIVERED' }
        ],
        returns: [{ id: 'r1', status: 'PENDING' }],
        transfers: [{ id: 't1', status: 'PENDING' }],
        users: [
          { id: 'u1', status: 'PENDING' },
          { id: 'u2', status: 'ACTIVE', role: 'RESELLER' },
          { id: 'u3', status: 'ACTIVE', role: 'ADMIN' }
        ],
        passwordResets: [
          { id: 'p1', status: 'PENDING' },
          { id: 'p2', status: 'APPROVED' }
        ],
        products: [
          { id: 'a', status: 'IN_STOCK' },
          { id: 'b', status: 'ASSIGNED' },
          { id: 'c', status: 'SOLD' }
        ],
        staleStock: 7
      },
      {
        area: 'admin',
        canApproveUsers: true,
        canSeePasswordResets: true
      }
    )
    expect(counts).toMatchObject({
      salesPending: 1,
      salesOverdue: 1,
      salesOpenInstallments: 2,
      shipmentsPending: 1,
      shipmentsInTransit: 1,
      returnsPending: 1,
      transfersPending: 1,
      usersPending: 1,
      passwordResetsPending: 1,
      usersActive: 1,
      productsInStock: 1,
      productsWithResellers: 1,
      staleStock: 7
    })
  })

  it('administradora usa as contagens do resumo, sem a lista de peças', () => {
    const counts = computeAttentionCounts(
      { productCounts: { inStock: 12, assigned: 5 } },
      { area: 'admin' }
    )
    expect(counts.productsInStock).toBe(12)
    expect(counts.productsWithResellers).toBe(5)
  })

  it('o resumo de zero peças vale zero, não "indefinido"', () => {
    const counts = computeAttentionCounts(
      { productCounts: { inStock: 0, assigned: 0 } },
      { area: 'admin' }
    )
    expect(counts.productsInStock).toBe(0)
  })

  it('deixa indefinido o que não carregou ou não pode ver', () => {
    const counts = computeAttentionCounts(
      { users: [{ id: 'u1', status: 'PENDING' }] },
      { area: 'admin', canApproveUsers: false }
    )
    expect(counts.salesPending).toBeUndefined()
    expect(counts.usersPending).toBeUndefined()
    expect(counts.passwordResetsPending).toBeUndefined()
  })

  it('separa as transferências que chegam para a revendedora', () => {
    const counts = computeAttentionCounts(
      {
        transfers: [
          { id: 't1', status: 'PENDING', toResellerId: ME },
          { id: 't2', status: 'PENDING', fromResellerId: ME, toResellerId: 'x' }
        ],
        products: [{ id: 'a', status: 'ASSIGNED' }],
        customers: [{}, {}]
      },
      { area: 'reseller', userId: ME, now: NOW }
    )
    expect(counts.transfersPending).toBe(2)
    expect(counts.transfersIncoming).toBe(1)
    expect(counts.piecesWithMe).toBe(1)
    expect(counts.customers).toBe(2)
  })
})

describe('countStalePieces', () => {
  it('conta peças que chegaram há mais de 30 dias e seguem com ela', () => {
    const stale = countStalePieces(
      {
        products: [
          { id: 'old', status: 'ASSIGNED' },
          { id: 'new', status: 'ASSIGNED' },
          { id: 'moved', status: 'ASSIGNED' },
          { id: 'sold', status: 'SOLD' }
        ],
        shipments: [
          {
            id: 's1',
            status: 'DELIVERED',
            resellerId: ME,
            createdAt: '2026-09-01T00:00:00Z',
            products: [{ id: 'old' }, { id: 'moved' }, { id: 'sold' }]
          },
          {
            id: 's2',
            status: 'DELIVERED',
            resellerId: ME,
            createdAt: '2026-11-25T00:00:00Z',
            products: [{ id: 'new' }]
          },
          {
            id: 's3',
            status: 'CANCELLED',
            resellerId: ME,
            createdAt: '2026-01-01T00:00:00Z',
            products: [{ id: 'new' }]
          }
        ],
        transfers: [
          {
            id: 't1',
            status: 'FINISHED',
            products: [
              { productId: 'moved', status: 'DONE' },
              { productId: 'refused', status: 'REJECTED' }
            ],
            toResellerId: ME,
            transferDate: '2026-11-30'
          }
        ]
      },
      ME,
      NOW
    )
    expect(stale).toBe(1)
  })

  it('fica indefinido enquanto as listas não carregam', () => {
    expect(
      countStalePieces({ products: [], shipments: undefined }, ME, NOW)
    ).toBeUndefined()
  })
})

describe('attentionSignals', () => {
  it('ordena atrasadas antes de pendências e omite zeros', () => {
    const signals = attentionSignals(
      { salesPending: 2, salesOverdue: 1, shipmentsPending: 0 },
      { area: 'admin' }
    )
    expect(signals.sales.map((s) => s.key)).toEqual([
      'salesOverdue',
      'salesPending'
    ])
    expect(signals.shipments).toEqual([])
  })

  it('para quem só consulta, pendência vira aviso', () => {
    const signals = attentionSignals(
      { shipmentsPending: 3 },
      { area: 'admin', canAct: false }
    )
    expect(signals.shipments[0]).toEqual({
      key: 'shipmentsPending',
      tone: 'info',
      value: 3
    })
  })
})

describe('buildQuickAccess', () => {
  it('põe as telas com pendência primeiro, as urgentes antes', () => {
    const cards = buildQuickAccess(
      {
        returnsPending: 1,
        salesOverdue: 2,
        suppliers: 4
      },
      { sales: 10 },
      { area: 'admin' }
    )
    expect(cards.map((c) => c.id).slice(0, 2)).toEqual(['sales', 'returns'])
    expect(cards[0].tone).toBe('urgent')
    expect(cards.find((c) => c.id === 'suppliers')?.metric).toEqual({
      key: 'suppliers',
      value: 4
    })
  })

  it('respeita as telas permitidas', () => {
    const cards = buildQuickAccess({}, {}, { area: 'admin' }, (id) =>
      ['sales', 'products'].includes(id)
    )
    expect(cards.map((c) => c.id)).toEqual(['sales', 'products'])
  })
})

describe('deriveNotifications', () => {
  it('prioriza atrasos, depois ações, depois avisos', () => {
    const list = deriveNotifications(
      {
        sales: [sale('a', 'PENDING'), sale('b', 'INSTALLMENTS_OVERDUE')],
        shipments: [
          { id: 's1', status: 'APPROVED', resellerName: 'Júlia' },
          { id: 's2', status: 'PENDING', resellerName: 'Renata' }
        ],
        staleStock: 5
      },
      { area: 'admin', canAct: true, now: NOW }
    )
    expect(list.map((n) => n.kind)).toEqual([
      'saleOverdue',
      'salePending',
      'shipmentPending',
      'shipmentInTransit',
      'staleStock'
    ])
    expect(list[0]).toMatchObject({
      id: 'saleOverdue:b',
      tone: 'urgent',
      subject: 'Cliente b',
      detail: 'Marina',
      href: '/home/sales?id=b'
    })
  })

  it('agrupa quando há muitos itens do mesmo tipo', () => {
    const shipments = ['1', '2', '3', '4'].map((id) => ({
      id,
      status: 'PENDING',
      createdAt: `2026-11-0${id}`
    }))
    const [group] = deriveNotifications(
      { shipments },
      { area: 'admin', now: NOW }
    )
    expect(group).toMatchObject({
      id: 'shipmentPending:group',
      count: 4,
      href: '/home/shipments',
      date: '2026-11-01',
      action: 'approve'
    })
    const more = deriveNotifications(
      { shipments: [...shipments, { id: '5', status: 'PENDING' }] },
      { area: 'admin', now: NOW }
    )
    // novo item muda a versão: o grupo dispensado volta a aparecer
    expect(more[0].version).not.toBe(group.version)
  })

  it('suporte vê as pendências com ação "ver"', () => {
    const [n] = deriveNotifications(
      { returns: [{ id: 'r1', status: 'PENDING', resellerName: 'Ana' }] },
      { area: 'admin', canAct: false, now: NOW }
    )
    expect(n).toMatchObject({ tone: 'info', action: 'view' })
  })

  it('só mostra cadastro e nova senha a quem pode aprovar', () => {
    const input = {
      users: [{ id: 'u1', status: 'PENDING', name: { value: 'Camila' } }],
      passwordResets: [{ id: 'p1', status: 'PENDING', username: 'Rita' }]
    }
    expect(deriveNotifications(input, { area: 'admin', now: NOW })).toEqual([])
    const list = deriveNotifications(input, {
      area: 'admin',
      canApproveUsers: true,
      canSeePasswordResets: true,
      now: NOW
    })
    expect(list.map((n) => [n.kind, n.subject, n.href])).toEqual([
      ['passwordReset', 'Rita', '/home/users'],
      ['userPending', 'Camila', '/home/users?id=u1']
    ])
  })

  it('revendedora: cobrar atrasadas, confirmar vendas e peças chegando', () => {
    const list = deriveNotifications(
      {
        sales: [sale('a', 'INSTALLMENTS_OVERDUE'), sale('b', 'PENDING')],
        transfers: [
          {
            id: 't1',
            status: 'PENDING',
            toResellerId: ME,
            fromResellerName: 'Renata',
            products: [
              { productId: 'p1', status: 'PENDING', modelName: 'Anel' }
            ]
          }
        ],
        shipments: [{ id: 's1', status: 'APPROVED', products: [{ id: 'x' }] }]
      },
      { area: 'reseller', userId: ME, now: NOW }
    )
    expect(list.map((n) => [n.kind, n.action])).toEqual([
      ['saleOverdue', 'charge'],
      ['salePending', 'confirm'],
      ['transferIncoming', 'open'],
      ['shipmentInTransit', 'open']
    ])
    expect(list[0].href).toBe('/my-space/sales?id=a')
    expect(list[0].detail).toBeUndefined()
  })
})

describe('marcas de lida e dispensada', () => {
  const n: AppNotification = {
    id: 'salePending:a',
    version: 'PENDING',
    kind: 'salePending',
    tone: 'action',
    page: 'sales',
    count: 1,
    href: '/home/sales?id=a',
    action: 'confirm'
  }

  it('vale só para a versão marcada', () => {
    const marks = markNotifications(EMPTY_MARKS, [n], 'dismissed')
    expect(isDismissed(n, marks)).toBe(true)
    expect(isRead(n, marks)).toBe(true)
    expect(isDismissed({ ...n, version: '2:abc' }, marks)).toBe(false)
  })

  it('esquece marcas de notificações que sumiram', () => {
    const marks = markNotifications(EMPTY_MARKS, [n], 'read')
    expect(pruneMarks(marks, []).read).toEqual({})
    expect(pruneMarks(marks, [n]).read).toEqual({ [n.id]: n.version })
  })

  it('lê o armazenamento com tolerância a lixo', () => {
    expect(parseMarks('nope')).toEqual(EMPTY_MARKS)
    expect(parseMarks(null)).toEqual(EMPTY_MARKS)
    expect(parseMarks('{"read":{"a":"1","b":2}}')).toEqual({
      read: { a: '1' },
      dismissed: {}
    })
  })

  it('hash estável', () => {
    expect(shortHash('a,b')).toBe(shortHash('a,b'))
    expect(shortHash('a,b')).not.toBe(shortHash('a,c'))
  })
})
