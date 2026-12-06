'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { PublicOrderDto } from '@/api/model'
import { checkSession, createOrder, markWaOpened } from '@/lib/account-api'
import { useSession } from '../account/SessionProvider'
import { FormMessage } from '../account/fields'
import { Button, buttonClasses } from '../ui/Button'

type Phase =
  | { name: 'idle' }
  | { name: 'loading' }
  | { name: 'done'; order: PublicOrderDto }
  | { name: 'error'; message: string }

// CTA "Quero esta peça". A página da peça continua estática (ISR): este
// componente consulta a sessão no navegador.
//
// Como o WhatsApp abre: depois da resposta do POST o navegador pode bloquear
// `window.open` (não é mais um clique direto, sobretudo no iOS). Em vez de
// depender disso, o sucesso mostra o código do pedido e um LINK gerado com o
// `waUrl` ("Abrir o WhatsApp"): o toque da cliente abre o app/aba sem bloqueio
// (target=_blank + noopener) e é ele que chama `wa-opened`, então o registro
// só acontece quando o WhatsApp realmente foi aberto.
export function WantButton({ slug }: { slug: string }) {
  const t = useTranslations('Product.want')
  const router = useRouter()
  const { status, setStatus } = useSession()
  const [phase, setPhase] = useState<Phase>({ name: 'idle' })

  const productPath = `/catalogo/${encodeURIComponent(slug)}`
  const toLogin = () =>
    router.push(`/conta/entrar?next=${encodeURIComponent(productPath)}`)

  const click = async () => {
    setPhase({ name: 'loading' })

    // Estado ainda neutro (clicou antes da checagem terminar): confere agora.
    let authenticated = status === 'authenticated'
    if (status === 'unknown') {
      authenticated = await checkSession()
      setStatus(authenticated ? 'authenticated' : 'anonymous')
    }
    if (!authenticated) {
      setPhase({ name: 'idle' })
      return toLogin()
    }

    const result = await createOrder({ items: [{ slug, quantity: 1 }] })
    if (result.ok && result.data) {
      return setPhase({ name: 'done', order: result.data })
    }
    if (result.status === 401) {
      setStatus('anonymous')
      setPhase({ name: 'idle' })
      return toLogin()
    }
    if (result.status === 409 && result.error === 'PROFILE_INCOMPLETE') {
      setPhase({ name: 'idle' })
      return router.push(
        `/conta/criar?etapa=perfil&next=${encodeURIComponent(productPath)}`
      )
    }
    const message = result.network
      ? t('errors.network')
      : result.status === 404
        ? t('errors.notFound')
        : result.status === 429
          ? t('errors.rate')
          : t('errors.generic')
    setPhase({ name: 'error', message })
  }

  if (phase.name === 'done') {
    const { order } = phase
    return (
      <div className="flex flex-col gap-3">
        <FormMessage tone="success">
          {t('sent', { code: order.code })}
        </FormMessage>
        <a
          href={order.waUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            void markWaOpened(order.code)
          }}
          className={buttonClasses('primary', 'lg')}
        >
          {t('openWhatsapp')}
        </a>
        <p className="text-sm text-muted">{t('openHint')}</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <Button
        size="lg"
        onClick={click}
        disabled={phase.name === 'loading'}
        aria-busy={phase.name === 'loading'}
      >
        {phase.name === 'loading' ? t('loading') : t('cta')}
      </Button>
      {phase.name === 'error' && (
        <FormMessage tone="error">{phase.message}</FormMessage>
      )}
    </div>
  )
}
