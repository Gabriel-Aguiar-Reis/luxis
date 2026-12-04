/**
 * O que precisa de atenção, derivado das listas que o app já carrega.
 *
 * Funções puras (sem React, sem i18n) para que a sidebar, o acesso rápido e a
 * central de notificações contem as mesmas coisas do mesmo jeito. Os textos
 * ficam nos componentes (`Attention.*` e `Notifications.*` nas mensagens).
 */

export type AttentionArea = 'admin' | 'reseller'

/** Dias sem sair do estoque para uma peça contar como "parada". */
export const STALE_DAYS = 30

/** Acima disso, os itens de um mesmo tipo viram uma notificação agrupada. */
export const MAX_SINGLE_NOTIFICATIONS = 3

// Formatos mínimos das listas (estruturais, para facilitar os testes).
export type SaleLike = {
  id: string
  status: string
  customerName?: string
  resellerName?: string
  saleDate?: string
}
export type ShipmentLike = {
  id: string
  status: string
  resellerId?: string
  resellerName?: string
  createdAt?: string
  products?: { id: string }[]
}
export type ReturnLike = {
  id: string
  status: string
  resellerName?: string
  createdAt?: string
}
export type TransferLike = {
  id: string
  status: string
  /** Peças do registro; só as concluídas (DONE) mudaram de revendedora. */
  products?: {
    productId?: string
    status?: string
    modelName?: string | null
  }[]
  fromResellerId?: string
  fromResellerName?: string
  toResellerId?: string
  toResellerName?: string
  transferDate?: string
}
export type UserLike = {
  id: string
  status?: string
  role?: string
  name?: { value: string } | string
  surname?: { value: string } | string
}
export type PasswordResetLike = {
  id: string
  status: string
  username?: string
  createdAt?: string
}
export type ProductLike = { id: string; status?: string }

export type AttentionInput = {
  sales?: SaleLike[] | null
  shipments?: ShipmentLike[] | null
  returns?: ReturnLike[] | null
  transfers?: TransferLike[] | null
  users?: UserLike[] | null
  passwordResets?: PasswordResetLike[] | null
  products?: ProductLike[] | null
  /** Contagens do resumo de produtos (administradora): dispensa baixar a lista. */
  productCounts?: { inStock: number; assigned: number } | null
  customers?: unknown[] | null
  suppliers?: unknown[] | null
  models?: unknown[] | null
  batches?: unknown[] | null
  /** Peças paradas: no estoque central (admin) ou há mais de `STALE_DAYS` com a revendedora. */
  staleStock?: number | null
  /**
   * Contagens por status vindas do servidor (`statusCounts` das páginas):
   * exatas mesmo quando só os itens mais antigos de cada tipo foram baixados.
   * Sem elas, contamos as listas.
   */
  statusCounts?: Partial<Record<CountedList, Record<string, number>>> | null
  /** Totais de cadastros quando a lista não foi baixada. */
  sizes?: Partial<
    Record<'customers' | 'suppliers' | 'models' | 'batches', number>
  > | null
  /** Revendedoras ativas (total do servidor). */
  usersActive?: number | null
  /** Peças com a revendedora (resumo de produtos). */
  piecesWithMe?: number | null
}

export type CountedList =
  | 'sales'
  | 'shipments'
  | 'returns'
  | 'transfers'
  | 'users'

export type AttentionContext = {
  area: AttentionArea
  /** Id da usuária logada (revendedora: separa transferências que chegam). */
  userId?: string
  /** Pode aprovar cadastros (administradora). */
  canApproveUsers?: boolean
  /** Pode atender pedidos de nova senha (administradora). */
  canSeePasswordResets?: boolean
  /** Pode agir nas pendências da operação (administradora, não o suporte). */
  canAct?: boolean
  now?: Date
}

/** `undefined` = ainda carregando ou sem permissão para ver. */
export type AttentionCounts = {
  salesPending?: number
  salesOverdue?: number
  salesOpenInstallments?: number
  shipmentsPending?: number
  shipmentsInTransit?: number
  returnsPending?: number
  returnsApproved?: number
  transfersPending?: number
  transfersIncoming?: number
  usersPending?: number
  passwordResetsPending?: number
  usersActive?: number
  productsInStock?: number
  productsWithResellers?: number
  piecesWithMe?: number
  staleStock?: number
  customers?: number
  suppliers?: number
  models?: number
  batches?: number
}

const countWhere = <T>(
  list: T[] | null | undefined,
  predicate: (item: T) => boolean
) => (list ? list.filter(predicate).length : undefined)

const byStatus =
  (...statuses: string[]) =>
  (item: { status?: string }) =>
    !!item.status && statuses.includes(item.status)

const sizeOf = (list: unknown[] | null | undefined) =>
  list ? list.length : undefined

/** Soma de `statusCounts` do servidor para os status pedidos (`undefined` se não veio). */
function statusTotal(
  input: Pick<AttentionInput, 'statusCounts'>,
  list: CountedList,
  ...statuses: string[]
): number | undefined {
  const counts = input.statusCounts?.[list]
  if (!counts) return undefined
  return statuses.reduce((sum, status) => sum + (counts[status] ?? 0), 0)
}

const DAY = 24 * 60 * 60 * 1000

/**
 * Peças da revendedora que chegaram até ela (romaneio ou transferência
 * concluída) há mais de `days` dias e continuam com ela.
 */
export function countStalePieces(
  input: Pick<AttentionInput, 'products' | 'shipments' | 'transfers'>,
  userId: string | undefined,
  now: Date,
  days = STALE_DAYS
): number | undefined {
  if (!input.products || !input.shipments || !input.transfers) return undefined
  const arrival = new Map<string, number>()
  const register = (productId: string, date?: string) => {
    if (!date) return
    const time = new Date(date).getTime()
    if (Number.isNaN(time)) return
    if ((arrival.get(productId) ?? 0) < time) arrival.set(productId, time)
  }
  for (const shipment of input.shipments) {
    if (shipment.status === 'CANCELLED' || shipment.status === 'PENDING')
      continue
    if (userId && shipment.resellerId && shipment.resellerId !== userId)
      continue
    for (const product of shipment.products ?? []) {
      register(product.id, shipment.createdAt)
    }
  }
  for (const transfer of input.transfers) {
    if (transfer.status !== 'FINISHED') continue
    if (userId && transfer.toResellerId !== userId) continue
    for (const piece of transfer.products ?? []) {
      if (piece.status === 'DONE' && piece.productId) {
        register(piece.productId, transfer.transferDate)
      }
    }
  }
  const limit = now.getTime() - days * DAY
  return input.products.filter((product) => {
    if (product.status && product.status !== 'ASSIGNED') return false
    const since = arrival.get(product.id)
    return since !== undefined && since < limit
  }).length
}

export function computeAttentionCounts(
  input: AttentionInput,
  ctx: AttentionContext
): AttentionCounts {
  const { area } = ctx
  const now = ctx.now ?? new Date()
  const counts: AttentionCounts = {
    salesPending:
      statusTotal(input, 'sales', 'PENDING') ??
      countWhere(input.sales, byStatus('PENDING')),
    salesOverdue:
      statusTotal(input, 'sales', 'INSTALLMENTS_OVERDUE') ??
      countWhere(input.sales, byStatus('INSTALLMENTS_OVERDUE')),
    salesOpenInstallments:
      statusTotal(
        input,
        'sales',
        'INSTALLMENTS_PENDING',
        'INSTALLMENTS_OVERDUE'
      ) ??
      countWhere(
        input.sales,
        byStatus('INSTALLMENTS_PENDING', 'INSTALLMENTS_OVERDUE')
      ),
    shipmentsPending:
      statusTotal(input, 'shipments', 'PENDING') ??
      countWhere(input.shipments, byStatus('PENDING')),
    shipmentsInTransit:
      statusTotal(input, 'shipments', 'APPROVED') ??
      countWhere(input.shipments, byStatus('APPROVED')),
    returnsPending:
      statusTotal(input, 'returns', 'PENDING') ??
      countWhere(input.returns, byStatus('PENDING')),
    returnsApproved:
      statusTotal(input, 'returns', 'APPROVED', 'PARTIALLY_ACCEPTED') ??
      countWhere(input.returns, byStatus('APPROVED', 'PARTIALLY_ACCEPTED')),
    transfersPending:
      statusTotal(input, 'transfers', 'PENDING') ??
      countWhere(input.transfers, byStatus('PENDING')),
    customers: input.sizes?.customers ?? sizeOf(input.customers),
    suppliers: input.sizes?.suppliers ?? sizeOf(input.suppliers),
    models: input.sizes?.models ?? sizeOf(input.models),
    batches: input.sizes?.batches ?? sizeOf(input.batches)
  }

  if (area === 'admin') {
    counts.productsInStock = input.productCounts
      ? input.productCounts.inStock
      : countWhere(input.products, byStatus('IN_STOCK'))
    counts.productsWithResellers = input.productCounts
      ? input.productCounts.assigned
      : countWhere(input.products, byStatus('ASSIGNED'))
    counts.staleStock = input.staleStock ?? undefined
    if (ctx.canApproveUsers) {
      counts.usersPending =
        statusTotal(input, 'users', 'PENDING') ??
        countWhere(input.users, byStatus('PENDING'))
    }
    if (ctx.canSeePasswordResets) {
      counts.passwordResetsPending = countWhere(
        input.passwordResets,
        byStatus('PENDING')
      )
    }
    counts.usersActive =
      input.usersActive ??
      countWhere(
        input.users,
        (user) => user.status === 'ACTIVE' && user.role === 'RESELLER'
      )
  } else {
    counts.piecesWithMe =
      input.piecesWithMe ??
      countWhere(input.products, (product) =>
        product.status ? product.status === 'ASSIGNED' : true
      )
    counts.transfersIncoming = countWhere(
      input.transfers,
      (transfer) =>
        transfer.status === 'PENDING' &&
        !!ctx.userId &&
        transfer.toResellerId === ctx.userId
    )
    counts.staleStock =
      input.staleStock ?? countStalePieces(input, ctx.userId, now)
  }
  return counts
}

// --- Sinais: números que aparecem ao lado do nome da tela ---------------

/**
 * `urgent`: algo atrasado; `action`: alguém precisa agir;
 * `info`: vale acompanhar; `neutral`: só um total.
 */
export type AttentionTone = 'urgent' | 'action' | 'info' | 'neutral'

export type AttentionSignalKey =
  | 'salesOverdue'
  | 'salesPending'
  | 'salesToConfirm'
  | 'salesOpenInstallments'
  | 'shipmentsPending'
  | 'shipmentsInTransit'
  | 'shipmentsIncoming'
  | 'returnsPending'
  | 'returnsApproved'
  | 'returnsInProgress'
  | 'transfersPending'
  | 'transfersIncoming'
  | 'usersPending'
  | 'passwordResetsPending'
  | 'staleStock'
  | 'productsWithResellers'

export type AttentionSignal = {
  key: AttentionSignalKey
  tone: AttentionTone
  value: number
}

const TONE_RANK: Record<AttentionTone, number> = {
  urgent: 0,
  action: 1,
  info: 2,
  neutral: 3
}

/** Peso para ordenar: atrasados antes de pendências, pendências antes de avisos. */
export const toneRank = (tone: AttentionTone) => TONE_RANK[tone]

function signal(
  key: AttentionSignalKey,
  tone: AttentionTone,
  value: number | undefined
): AttentionSignal[] {
  return value && value > 0 ? [{ key, tone, value }] : []
}

/**
 * Sinais por tela (chave = id em PAGE_INDEX). Só entram valores > 0, já
 * ordenados do mais urgente para o menos.
 */
export function attentionSignals(
  counts: AttentionCounts,
  ctx: Pick<AttentionContext, 'area' | 'canAct'>
): Record<string, AttentionSignal[]> {
  // Quem só consulta (suporte) vê as pendências como aviso, não como tarefa.
  const act: AttentionTone = ctx.canAct === false ? 'info' : 'action'
  const result: Record<string, AttentionSignal[]> =
    ctx.area === 'admin'
      ? {
          products: signal('staleStock', 'info', counts.staleStock),
          shipments: [
            ...signal('shipmentsPending', act, counts.shipmentsPending),
            ...signal('shipmentsInTransit', 'info', counts.shipmentsInTransit)
          ],
          sales: [
            ...signal('salesOverdue', 'urgent', counts.salesOverdue),
            ...signal('salesPending', act, counts.salesPending)
          ],
          returns: [
            ...signal('returnsPending', act, counts.returnsPending),
            ...signal('returnsApproved', 'info', counts.returnsApproved)
          ],
          transfers: signal('transfersPending', act, counts.transfersPending),
          users: [
            ...signal(
              'passwordResetsPending',
              'urgent',
              counts.passwordResetsPending
            ),
            ...signal('usersPending', 'action', counts.usersPending)
          ]
        }
      : {
          inventory: signal('staleStock', 'info', counts.staleStock),
          sales: [
            ...signal('salesOverdue', 'urgent', counts.salesOverdue),
            ...signal('salesToConfirm', 'action', counts.salesPending)
          ],
          shipments: signal(
            'shipmentsIncoming',
            'info',
            counts.shipmentsInTransit
          ),
          returns: signal(
            'returnsInProgress',
            'info',
            (counts.returnsPending ?? 0) + (counts.returnsApproved ?? 0)
          ),
          transfers: [
            ...signal('transfersIncoming', 'info', counts.transfersIncoming),
            ...signal(
              'transfersPending',
              'info',
              (counts.transfersPending ?? 0) - (counts.transfersIncoming ?? 0)
            )
          ]
        }
  for (const key of Object.keys(result)) {
    result[key].sort((a, b) => toneRank(a.tone) - toneRank(b.tone))
  }
  return result
}

// --- Acesso rápido ---------------------------------------------------------

export type QuickAccessMetricKey =
  | 'suppliers'
  | 'models'
  | 'batches'
  | 'productsInStock'
  | 'shipmentsTotal'
  | 'salesTotal'
  | 'returnsTotal'
  | 'transfersTotal'
  | 'usersActive'
  | 'piecesWithMe'
  | 'customers'

export type QuickAccessCard = {
  /** Id da página em PAGE_INDEX. */
  id: string
  /** Número principal do card; `undefined` enquanto carrega. */
  metric?: { key: QuickAccessMetricKey; value: number | undefined }
  signals: AttentionSignal[]
  /** Números de contexto (neutros) que só o card mostra, não a sidebar. */
  extras: AttentionSignal[]
  /** Tom mais forte entre os sinais (`neutral` se não há nada). */
  tone: AttentionTone
}

const QUICK_ACCESS_ORDER: Record<AttentionArea, string[]> = {
  admin: [
    'sales',
    'shipments',
    'returns',
    'transfers',
    'products',
    'users',
    'batches',
    'models',
    'suppliers'
  ],
  reseller: [
    'sales',
    'inventory',
    'customers',
    'shipments',
    'transfers',
    'returns'
  ]
}

export function buildQuickAccess(
  counts: AttentionCounts,
  totals: {
    sales?: number
    shipments?: number
    returns?: number
    transfers?: number
  },
  ctx: Pick<AttentionContext, 'area' | 'canAct'>,
  /** Telas que a pessoa pode abrir (ids de PAGE_INDEX). */
  allowed?: (id: string) => boolean
): QuickAccessCard[] {
  const signals = attentionSignals(counts, ctx)
  const metrics: Record<string, QuickAccessCard['metric']> = {
    suppliers: { key: 'suppliers', value: counts.suppliers },
    models: { key: 'models', value: counts.models },
    batches: { key: 'batches', value: counts.batches },
    products: { key: 'productsInStock', value: counts.productsInStock },
    inventory: { key: 'piecesWithMe', value: counts.piecesWithMe },
    customers: { key: 'customers', value: counts.customers },
    shipments: { key: 'shipmentsTotal', value: totals.shipments },
    sales: { key: 'salesTotal', value: totals.sales },
    returns: { key: 'returnsTotal', value: totals.returns },
    transfers: { key: 'transfersTotal', value: totals.transfers },
    users: { key: 'usersActive', value: counts.usersActive }
  }
  const extras: Record<string, AttentionSignal[]> =
    ctx.area === 'admin'
      ? {
          products: signal(
            'productsWithResellers',
            'neutral',
            counts.productsWithResellers
          )
        }
      : {
          sales: signal(
            'salesOpenInstallments',
            'neutral',
            counts.salesOpenInstallments
          )
        }
  const order = QUICK_ACCESS_ORDER[ctx.area]
  const cards = order
    .filter((id) => !allowed || allowed(id))
    .map<QuickAccessCard>((id) => {
      const cardSignals = signals[id] ?? []
      const tone = cardSignals.reduce<AttentionTone>(
        (best, s) => (toneRank(s.tone) < toneRank(best) ? s.tone : best),
        'neutral'
      )
      return {
        id,
        metric: metrics[id],
        signals: cardSignals,
        extras: extras[id] ?? [],
        tone
      }
    })
  // Com pendência primeiro (mais urgente antes); empate mantém a ordem do menu.
  return cards
    .map((card, index) => ({ card, index }))
    .sort((a, b) => {
      const byTone = toneRank(a.card.tone) - toneRank(b.card.tone)
      if (byTone !== 0) return byTone
      return a.index - b.index
    })
    .map(({ card }) => card)
}

// --- Notificações ----------------------------------------------------------

export type NotificationKind =
  | 'saleOverdue'
  | 'passwordReset'
  | 'userPending'
  | 'salePending'
  | 'transferIncoming'
  | 'shipmentPending'
  | 'returnPending'
  | 'transferPending'
  | 'shipmentInTransit'
  | 'returnApproved'
  | 'staleStock'

export type NotificationAction =
  | 'open'
  | 'view'
  | 'approve'
  | 'confirm'
  | 'charge'
  | 'review'

export type AppNotification = {
  /** Estável enquanto o mesmo item (ou grupo) estiver pendente. */
  id: string
  /**
   * Muda quando o estado muda (status, itens do grupo, quantidade). Lida ou
   * dispensada vale só para a versão em que foi marcada.
   */
  version: string
  kind: NotificationKind
  tone: Exclude<AttentionTone, 'neutral'>
  /** Página da área (id em PAGE_INDEX) a que a notificação pertence. */
  page: string
  /** 1 = um item só; > 1 = agrupada. */
  count: number
  /** Nome principal (cliente, revendedora, peça) quando é um item só. */
  subject?: string
  /** Complemento (ex.: revendedora da venda). */
  detail?: string
  date?: string
  href: string
  action: NotificationAction
}

const KIND_ORDER: NotificationKind[] = [
  'saleOverdue',
  'passwordReset',
  'userPending',
  'salePending',
  'transferIncoming',
  'shipmentPending',
  'returnPending',
  'transferPending',
  'shipmentInTransit',
  'returnApproved',
  'staleStock'
]

/** Hash curto e estável (djb2) para versionar grupos de ids. */
export function shortHash(value: string): string {
  let hash = 5381
  for (let i = 0; i < value.length; i++) {
    hash = ((hash << 5) + hash + value.charCodeAt(i)) | 0
  }
  return (hash >>> 0).toString(36)
}

const nameOf = (value?: { value: string } | string) =>
  typeof value === 'string' ? value : (value?.value ?? '')

type KindSpec<T> = {
  kind: NotificationKind
  tone: AppNotification['tone']
  page: string
  action: NotificationAction
  items: T[]
  getId: (item: T) => string
  getStatus: (item: T) => string
  getSubject?: (item: T) => string | undefined
  getDetail?: (item: T) => string | undefined
  getDate?: (item: T) => string | undefined
  /** Item só tem página de detalhe se a lista abre `?id=`. */
  openById?: boolean
  /**
   * Total exato no servidor, quando `items` traz só os mais antigos. Acima de
   * `MAX_SINGLE_NOTIFICATIONS` vira um grupo com este total.
   */
  total?: number
}

function expand<T>(spec: KindSpec<T>, base: string): AppNotification[] {
  const { items } = spec
  const total = Math.max(spec.total ?? 0, items.length)
  if (total === 0) return []
  const listHref = `${base}/${spec.page}`
  if (total > MAX_SINGLE_NOTIFICATIONS) {
    const ids = items.map(spec.getId).sort()
    const dates = items
      .map((item) => spec.getDate?.(item))
      .filter((d): d is string => !!d)
      .sort()
    return [
      {
        id: `${spec.kind}:group`,
        version: `${total}:${shortHash(ids.join(','))}`,
        kind: spec.kind,
        tone: spec.tone,
        page: spec.page,
        count: total,
        // a mais antiga define a urgência do grupo
        date: dates[0],
        href: listHref,
        action: spec.action === 'open' ? 'view' : spec.action
      }
    ]
  }
  return items.map((item) => {
    const id = spec.getId(item)
    return {
      id: `${spec.kind}:${id}`,
      version: spec.getStatus(item),
      kind: spec.kind,
      tone: spec.tone,
      page: spec.page,
      count: 1,
      subject: spec.getSubject?.(item) || undefined,
      detail: spec.getDetail?.(item) || undefined,
      date: spec.getDate?.(item),
      href:
        spec.openById === false
          ? listHref
          : `${listHref}?id=${encodeURIComponent(id)}`,
      action: spec.action
    }
  })
}

/**
 * Lista priorizada do que merece aviso: atrasados, depois o que pede uma ação
 * sua, depois o que vale acompanhar. Dentro do mesmo tipo, o que espera há
 * mais tempo vem antes.
 */
export function deriveNotifications(
  input: AttentionInput,
  ctx: AttentionContext
): AppNotification[] {
  const now = ctx.now ?? new Date()
  const isAdmin = ctx.area === 'admin'
  const base = isAdmin ? '/home' : '/my-space'
  const canAct = isAdmin ? ctx.canAct !== false : true
  const actOr = (action: NotificationAction): NotificationAction =>
    canAct ? action : 'view'
  const withStatus = <T extends { status?: string }>(
    list: T[] | null | undefined,
    ...statuses: string[]
  ) => (list ?? []).filter(byStatus(...statuses))

  const specs: KindSpec<never>[] = []
  const add = <T>(spec: KindSpec<T>) =>
    specs.push(spec as unknown as KindSpec<never>)

  const sales = input.sales ?? []
  add({
    kind: 'saleOverdue',
    tone: 'urgent',
    page: 'sales',
    action: isAdmin ? 'open' : 'charge',
    items: sales.filter(byStatus('INSTALLMENTS_OVERDUE')),
    total: statusTotal(input, 'sales', 'INSTALLMENTS_OVERDUE'),
    getId: (s) => s.id,
    getStatus: (s) => s.status,
    getSubject: (s) => s.customerName,
    getDetail: (s) => (isAdmin ? s.resellerName : undefined),
    getDate: (s) => s.saleDate
  })
  add({
    kind: 'salePending',
    tone: canAct ? 'action' : 'info',
    page: 'sales',
    action: actOr('confirm'),
    items: sales.filter(byStatus('PENDING')),
    total: statusTotal(input, 'sales', 'PENDING'),
    getId: (s) => s.id,
    getStatus: (s) => s.status,
    getSubject: (s) => (isAdmin ? s.resellerName : s.customerName),
    getDetail: (s) => (isAdmin ? s.customerName : undefined),
    getDate: (s) => s.saleDate
  })

  if (isAdmin) {
    if (ctx.canSeePasswordResets) {
      add({
        kind: 'passwordReset',
        tone: 'urgent',
        page: 'users',
        action: 'review',
        items: withStatus(input.passwordResets, 'PENDING'),
        getId: (r) => r.id,
        getStatus: (r) => r.status,
        getSubject: (r) => r.username,
        getDate: (r) => r.createdAt,
        // os pedidos ficam numa aba da tela de usuárias, sem ?id=
        openById: false
      })
    }
    if (ctx.canApproveUsers) {
      add({
        kind: 'userPending',
        tone: 'action',
        page: 'users',
        action: 'approve',
        items: withStatus(input.users, 'PENDING'),
        total: statusTotal(input, 'users', 'PENDING'),
        getId: (u) => u.id,
        getStatus: (u) => u.status ?? '',
        getSubject: (u) => `${nameOf(u.name)} ${nameOf(u.surname)}`.trim()
      })
    }
    add({
      kind: 'shipmentPending',
      tone: canAct ? 'action' : 'info',
      page: 'shipments',
      action: actOr('approve'),
      items: withStatus(input.shipments, 'PENDING'),
      total: statusTotal(input, 'shipments', 'PENDING'),
      getId: (s) => s.id,
      getStatus: (s) => s.status,
      getSubject: (s) => s.resellerName,
      getDate: (s) => s.createdAt
    })
    add({
      kind: 'returnPending',
      tone: canAct ? 'action' : 'info',
      page: 'returns',
      action: actOr('approve'),
      items: withStatus(input.returns, 'PENDING'),
      total: statusTotal(input, 'returns', 'PENDING'),
      getId: (r) => r.id,
      getStatus: (r) => r.status,
      getSubject: (r) => r.resellerName,
      getDate: (r) => r.createdAt
    })
    add({
      kind: 'transferPending',
      tone: canAct ? 'action' : 'info',
      page: 'transfers',
      action: actOr('approve'),
      items: withStatus(input.transfers, 'PENDING'),
      total: statusTotal(input, 'transfers', 'PENDING'),
      getId: (t) => t.id,
      getStatus: (t) => t.status,
      getSubject: (t) => t.fromResellerName,
      getDetail: (t) => t.toResellerName,
      getDate: (t) => t.transferDate
    })
    add({
      kind: 'shipmentInTransit',
      tone: 'info',
      page: 'shipments',
      action: 'open',
      items: withStatus(input.shipments, 'APPROVED'),
      total: statusTotal(input, 'shipments', 'APPROVED'),
      getId: (s) => s.id,
      getStatus: (s) => s.status,
      getSubject: (s) => s.resellerName,
      getDate: (s) => s.createdAt
    })
    add({
      kind: 'returnApproved',
      tone: 'info',
      page: 'returns',
      action: 'open',
      items: withStatus(input.returns, 'APPROVED'),
      total: statusTotal(input, 'returns', 'APPROVED'),
      getId: (r) => r.id,
      getStatus: (r) => r.status,
      getSubject: (r) => r.resellerName,
      getDate: (r) => r.createdAt
    })
  } else {
    const transfers = withStatus(input.transfers, 'PENDING')
    const incoming = transfers.filter(
      (t) => !!ctx.userId && t.toResellerId === ctx.userId
    )
    add({
      kind: 'transferIncoming',
      tone: 'info',
      page: 'transfers',
      action: 'open',
      items: incoming,
      getId: (t) => t.id,
      getStatus: (t) => t.status,
      getSubject: (t) => t.fromResellerName,
      getDetail: (t) => t.products?.[0]?.modelName ?? undefined,
      getDate: (t) => t.transferDate
    })
    add({
      kind: 'transferPending',
      tone: 'info',
      page: 'transfers',
      action: 'open',
      items: transfers.filter((t) => !incoming.includes(t)),
      getId: (t) => t.id,
      getStatus: (t) => t.status,
      getSubject: (t) => t.toResellerName,
      getDetail: (t) => t.products?.[0]?.modelName ?? undefined,
      getDate: (t) => t.transferDate
    })
    add({
      kind: 'shipmentInTransit',
      tone: 'info',
      page: 'shipments',
      action: 'open',
      items: withStatus(input.shipments, 'APPROVED'),
      total: statusTotal(input, 'shipments', 'APPROVED'),
      getId: (s) => s.id,
      getStatus: (s) => s.status,
      getDate: (s) => s.createdAt
    })
    add({
      kind: 'returnPending',
      tone: 'info',
      page: 'returns',
      action: 'open',
      items: withStatus(input.returns, 'PENDING'),
      total: statusTotal(input, 'returns', 'PENDING'),
      getId: (r) => r.id,
      getStatus: (r) => r.status,
      getDate: (r) => r.createdAt
    })
    add({
      kind: 'returnApproved',
      tone: 'info',
      page: 'returns',
      action: 'open',
      items: withStatus(input.returns, 'APPROVED'),
      total: statusTotal(input, 'returns', 'APPROVED'),
      getId: (r) => r.id,
      getStatus: (r) => r.status,
      getDate: (r) => r.createdAt
    })
  }

  const notifications = specs.flatMap((spec) => expand(spec, base))

  const stale = isAdmin
    ? (input.staleStock ?? undefined)
    : (input.staleStock ?? countStalePieces(input, ctx.userId, now))
  if (stale && stale > 0) {
    notifications.push({
      id: 'staleStock:group',
      version: String(stale),
      kind: 'staleStock',
      tone: 'info',
      page: isAdmin ? 'products' : 'inventory',
      count: stale,
      href: isAdmin ? '/home/products' : '/my-space/inventory',
      action: 'view'
    })
  }

  return sortNotifications(notifications)
}

export function sortNotifications(list: AppNotification[]): AppNotification[] {
  return [...list].sort((a, b) => {
    const byTone = toneRank(a.tone) - toneRank(b.tone)
    if (byTone !== 0) return byTone
    const byKind = KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)
    if (byKind !== 0) return byKind
    // o que espera há mais tempo primeiro; sem data vai para o fim
    if (a.date && b.date) return a.date < b.date ? -1 : a.date > b.date ? 1 : 0
    if (a.date) return -1
    if (b.date) return 1
    return 0
  })
}

// --- Lidas e dispensadas -----------------------------------------------------

export type NotificationMarks = {
  read: Record<string, string>
  dismissed: Record<string, string>
}

export const EMPTY_MARKS: NotificationMarks = { read: {}, dismissed: {} }

export const isRead = (n: AppNotification, marks: NotificationMarks) =>
  marks.read[n.id] === n.version || isDismissed(n, marks)

export const isDismissed = (n: AppNotification, marks: NotificationMarks) =>
  marks.dismissed[n.id] === n.version

export function markNotifications(
  marks: NotificationMarks,
  list: AppNotification[],
  type: keyof NotificationMarks
): NotificationMarks {
  const next = { ...marks[type] }
  for (const n of list) next[n.id] = n.version
  return { ...marks, [type]: next }
}

/**
 * Esquece marcas de notificações que não existem mais, para o armazenamento
 * local não crescer para sempre. Se a lista ainda não carregou, não mexe.
 */
export function pruneMarks(
  marks: NotificationMarks,
  current: AppNotification[]
): NotificationMarks {
  const alive = new Set(current.map((n) => n.id))
  const keep = (record: Record<string, string>) =>
    Object.fromEntries(Object.entries(record).filter(([id]) => alive.has(id)))
  return { read: keep(marks.read), dismissed: keep(marks.dismissed) }
}

export function parseMarks(raw: string | null): NotificationMarks {
  if (!raw) return EMPTY_MARKS
  try {
    const value = JSON.parse(raw) as Partial<NotificationMarks>
    const clean = (record: unknown) =>
      record && typeof record === 'object'
        ? Object.fromEntries(
            Object.entries(record as Record<string, unknown>).filter(
              (entry): entry is [string, string] => typeof entry[1] === 'string'
            )
          )
        : {}
    return { read: clean(value.read), dismissed: clean(value.dismissed) }
  } catch {
    return EMPTY_MARKS
  }
}
