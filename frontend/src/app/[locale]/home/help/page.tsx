import { HelpPage } from '@/components/help/help-page'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminHelpPage() {
  return (
    <PageShell area="admin" pageId="help" mode="scroll">
      <HelpPage area="admin" />
    </PageShell>
  )
}
