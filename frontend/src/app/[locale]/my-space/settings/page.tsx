import { SettingsPage } from '@/components/settings/settings-page'
import { PageShell } from '@/components/layout/page-shell'

export default function ResellerSettingsPage() {
  return (
    <PageShell area="reseller" pageId="settings" mode="scroll">
      <SettingsPage />
    </PageShell>
  )
}
