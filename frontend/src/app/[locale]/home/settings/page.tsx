import { SettingsPage } from '@/components/settings/settings-page'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminSettingsPage() {
  return (
    <PageShell area="admin" pageId="settings" mode="scroll">
      <SettingsPage />
    </PageShell>
  )
}
