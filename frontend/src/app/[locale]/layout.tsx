import { NextIntlClientProvider, hasLocale } from 'next-intl'
import { setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { SessionFeedbackListener } from '@/components/auth/session-feedback-listener'
import { DevToolsMount } from '@/components/dev/dev-tools-mount'
import { NetworkMessagesRegistrar } from '@/components/network-messages-registrar'
import { routing } from '@/lib/i18n/routing'
import { getMessages } from '@/lib/i18n/getMessages'

export default async function LocaleLayout({
  children,
  params
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  // Ensures nested Server Components (e.g. page.tsx and PageBreadcrumbHeader)
  // resolve getTranslations()/getLocale() to this segment's locale instead of
  // silently falling back to the default locale.
  setRequestLocale(locale)

  const messages = await getMessages(locale)

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <NetworkMessagesRegistrar />
      <SessionFeedbackListener />
      {children}
      <DevToolsMount />
    </NextIntlClientProvider>
  )
}
