'use client'

import { useTranslations } from 'next-intl'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { PublicCatalogItemDto } from '@/api/model'
import { API_BASE } from '@/lib/account-api'
import { formatPrice } from '../../app/_lib/price'
import { Button } from '../ui/Button'
import { Container, Section } from '../ui/Container'
import { useCart } from './CartProvider'
import { CheckoutButton } from './CheckoutButton'

// `null` = não resolveu (404, erro ou rede): a linha vira "Peça indisponível".
type Resolved = PublicCatalogItemDto | null

async function fetchItem(slug: string): Promise<Resolved> {
  try {
    const res = await fetch(`${API_BASE}/catalog/${encodeURIComponent(slug)}`, {
      credentials: 'same-origin'
    })
    if (!res.ok) return null
    const data = (await res.json()) as PublicCatalogItemDto
    return data?.slug === slug ? data : null
  } catch {
    return null
  }
}

const qtyButton =
  'inline-flex size-11 items-center justify-center rounded-md border border-border text-lg font-medium hover:bg-secondary/60 disabled:pointer-events-none disabled:opacity-50'

// Nome, foto e preço vêm do catálogo público a cada visita; o carrinho guarda
// só slug e quantidade. O preço é informativo: o valor final é confirmado no
// pedido, calculado pelo servidor.
export function CartView() {
  const t = useTranslations('Cart')
  const { items, ready, setQty, remove } = useCart()
  const [catalog, setCatalog] = useState<Record<string, Resolved>>({})
  // Pedido feito ou aviso de peças removidas: o checkout continua montado
  // mesmo com o carrinho vazio.
  const [outcome, setOutcome] = useState<'placed' | 'notice' | null>(null)

  const slugKey = items.map((item) => item.slug).join(',')
  useEffect(() => {
    const missing = items
      .map((item) => item.slug)
      .filter((slug) => !(slug in catalog))
    if (missing.length === 0) return
    let alive = true
    for (const slug of missing) {
      fetchItem(slug).then((found) => {
        if (alive) setCatalog((prev) => ({ ...prev, [slug]: found }))
      })
    }
    return () => {
      alive = false
    }
  }, [slugKey])

  if (!ready) {
    return (
      <Wrapper>
        <p role="status" className="min-h-40 text-muted">
          {t('loading')}
        </p>
      </Wrapper>
    )
  }

  if (items.length === 0 && !outcome) {
    return (
      <Wrapper>
        <div className="flex flex-col items-start gap-4">
          <h2 className="text-2xl font-semibold">{t('emptyTitle')}</h2>
          <p className="max-w-prose">{t('emptyText')}</p>
          <Button href="/catalogo" size="lg">
            {t('toCatalog')}
          </Button>
        </div>
      </Wrapper>
    )
  }

  // Estimativa só quando todas as peças resolveram.
  const allResolved = items.every((item) => catalog[item.slug])
  const estimate = allResolved
    ? items.reduce(
        (sum, item) =>
          sum + Number(catalog[item.slug]?.price ?? 0) * item.quantity,
        0
      )
    : null

  return (
    <Wrapper>
      {items.length === 0 && outcome === 'notice' && (
        <div className="mb-6 flex flex-col items-start gap-4">
          <h2 className="text-2xl font-semibold">{t('emptyTitle')}</h2>
          <Button href="/catalogo" size="lg">
            {t('toCatalog')}
          </Button>
        </div>
      )}
      <ul className="flex flex-col gap-4">
        {items.map((item) => {
          const found = catalog[item.slug]
          const pending = !(item.slug in catalog)
          const name = found?.name ?? t('unavailable')
          const image = found?.images[0]
          return (
            <li
              key={item.slug}
              className="flex gap-4 rounded-lg border border-border p-3 sm:p-4"
            >
              {image ? (
                <Image
                  src={image.url}
                  alt={image.alt || name}
                  width={160}
                  height={160}
                  className="size-20 shrink-0 rounded-md object-cover sm:size-28"
                />
              ) : (
                <div className="size-20 shrink-0 rounded-md bg-secondary/50 sm:size-28" />
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                {pending ? (
                  <p className="text-muted">{t('loading')}</p>
                ) : found ? (
                  <>
                    <Link
                      href={`/catalogo/${encodeURIComponent(found.slug)}`}
                      className="font-semibold leading-snug hover:underline"
                    >
                      {found.name}
                    </Link>
                    <p className="text-primary">
                      {t('unitPrice', { price: formatPrice(found.price) })}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold">{t('unavailable')}</p>
                    <p className="text-sm text-muted">{t('unavailableHint')}</p>
                  </>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-2">
                  {found && (
                    <div
                      role="group"
                      aria-label={t('quantity', { name })}
                      className="flex items-center gap-1"
                    >
                      <button
                        type="button"
                        className={qtyButton}
                        aria-label={t('decrease', { name })}
                        disabled={item.quantity <= 1}
                        onClick={() => setQty(item.slug, item.quantity - 1)}
                      >
                        −
                      </button>
                      <span
                        aria-live="polite"
                        className="min-w-8 text-center text-lg font-medium"
                      >
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        className={qtyButton}
                        aria-label={t('increase', { name })}
                        disabled={item.quantity >= 20}
                        onClick={() => setQty(item.slug, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('removeItem', { name })}
                    onClick={() => remove(item.slug)}
                  >
                    {t('remove')}
                  </Button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      {items.length > 0 && (
        <div className="mt-6 flex flex-col gap-1">
          {estimate !== null && (
            <p className="text-lg font-medium">
              {t('estimate', { price: formatPrice(estimate.toFixed(2)) })}
            </p>
          )}
          <p className="text-sm text-muted">{t('finalNote')}</p>
        </div>
      )}
      <div className="mt-6">
        <CheckoutButton onOutcome={setOutcome} />
      </div>
    </Wrapper>
  )
}

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <Section>
      <Container className="max-w-3xl">{children}</Container>
    </Section>
  )
}
