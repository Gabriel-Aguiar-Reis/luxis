import { HelpPage } from '@/components/help/help-page'
import { PageShell } from '@/components/layout/page-shell'

export default function ResellerHelpPage() {
  return (
    <PageShell area="reseller" pageId="help" mode="scroll">
      <HelpPage area="reseller" />
    </PageShell>
  )
}
