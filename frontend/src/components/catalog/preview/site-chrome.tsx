'use client'

import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'

export type Device = 'mobile' | 'desktop'

/** Largura da moldura de cada aparelho (px). */
export const DEVICE_WIDTH: Record<Device, number> = {
  mobile: 390,
  desktop: 1024
}

/** Colunas da grade do site em cada aparelho (2 no celular, 4 no computador). */
export const DEVICE_COLUMNS: Record<Device, number> = {
  mobile: 2,
  desktop: 4
}

/**
 * Moldura simples de aparelho com largura fixa. As colunas da grade vêm do
 * aparelho (e não da janela), por isso o preview é fiel mesmo numa tela pequena.
 */
export function DeviceFrame({
  device,
  label,
  children
}: {
  device: Device
  label: string
  children: ReactNode
}) {
  const t = useTranslations('CatalogPage.site')
  const isMobile = device === 'mobile'
  return (
    <div className="overflow-x-auto pb-2">
      <section
        aria-label={label}
        data-device={device}
        data-width={DEVICE_WIDTH[device]}
        style={{
          width: DEVICE_WIDTH[device],
          maxWidth: isMobile ? '100%' : undefined
        }}
        className={cn(
          'bg-site-background text-site-text mx-auto overflow-hidden font-sans',
          isMobile
            ? 'rounded-[2rem] border-[10px] border-neutral-800 shadow-xl'
            : 'border-site-border-strong/40 rounded-lg border shadow-xl'
        )}
      >
        {!isMobile && (
          <div
            aria-hidden="true"
            className="flex items-center gap-1.5 border-b border-neutral-300 bg-neutral-200 px-3 py-2"
          >
            <span className="size-2.5 rounded-full bg-neutral-400" />
            <span className="size-2.5 rounded-full bg-neutral-400" />
            <span className="size-2.5 rounded-full bg-neutral-400" />
            <span className="ml-3 rounded bg-white px-3 py-0.5 text-xs text-neutral-500">
              {t('address')}
            </span>
          </div>
        )}
        <header className="border-site-border bg-site-surface flex items-center justify-between border-b px-4 py-3">
          <span className="font-site-heading text-site-primary text-xl font-semibold">
            {t('brand')}
          </span>
          {!isMobile && (
            <nav
              aria-hidden="true"
              className="text-site-text flex gap-5 text-sm font-medium"
            >
              <span>{t('navHome')}</span>
              <span>{t('navCatalog')}</span>
              <span>{t('navAbout')}</span>
            </nav>
          )}
        </header>
        {children}
      </section>
    </div>
  )
}

/** Botão "de mentira" no estilo do site (ilustrativo: não faz nada). */
export function SiteButton({
  children,
  variant = 'primary',
  disabled,
  className,
  onClick,
  ...rest
}: {
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'ghost'
  disabled?: boolean
  className?: string
  onClick?: () => void
} & Omit<React.ComponentProps<'button'>, 'className' | 'onClick'>) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-11 items-center justify-center rounded-md px-5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        variant === 'primary' && 'bg-site-primary text-white',
        variant === 'secondary' && 'bg-site-secondary text-site-text',
        variant === 'ghost' && 'text-site-primary bg-transparent',
        className
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
