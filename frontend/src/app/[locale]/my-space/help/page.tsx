import { getTranslations } from 'next-intl/server'
import { HelpPage } from '@/components/help/help-page'
import { PageBreadcrumbHeader } from '@/components/layout/page-breadcrumb-header'

export default async function ResellerHelpPage() {
  const t = await getTranslations('Help')

  return (
    <>
      <PageBreadcrumbHeader homeHref="/my-space" title={t('title')} />
      <HelpPage area="reseller" />
    </>
  )
}
