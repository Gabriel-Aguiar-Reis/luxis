import { getTranslations } from 'next-intl/server'
import { HelpPage } from '@/components/help/help-page'
import { PageBreadcrumbHeader } from '@/components/layout/page-breadcrumb-header'

export default async function AdminHelpPage() {
  const t = await getTranslations('Help')

  return (
    <>
      <PageBreadcrumbHeader homeHref="/home" title={t('title')} />
      <HelpPage area="admin" />
    </>
  )
}
