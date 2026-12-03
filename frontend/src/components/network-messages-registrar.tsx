'use client'

import { useTranslations } from 'next-intl'
import { setNetworkMessages } from '@/lib/network-messages'

export function NetworkMessagesRegistrar() {
  const t = useTranslations('Network')

  setNetworkMessages({
    serverWaking: t('serverWaking'),
    sessionExpired: t('sessionExpired'),
    forbidden: t('forbidden'),
    notFound: t('notFound'),
    tooManyRequests: t('tooManyRequests'),
    validation: t('validation'),
    conflict: t('conflict'),
    server: t('server'),
    timeout: t('timeout')
  })

  return null
}
