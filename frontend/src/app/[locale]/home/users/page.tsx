import { UsersPage } from '@/components/users/users-page'
import { PageShell } from '@/components/layout/page-shell'

export default function AdminUsersPage() {
  return (
    <PageShell area="admin" pageId="users" helpTopic="users">
      <UsersPage />
    </PageShell>
  )
}
