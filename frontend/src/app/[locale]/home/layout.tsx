import { AdminAreaSessionSync } from '@/components/auth/admin-area-session-sync'
import { AdminSidebar } from '@/components/admin-sidebar'
import { OnboardingModal } from '@/components/onboarding/onboarding-modal'
import { CommandMenuProvider } from '@/components/layout/command-menu'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'

export default function AdminLayout({
  children
}: {
  children: React.ReactNode
}) {
  return (
    <SidebarProvider>
      <AdminAreaSessionSync />
      <AdminSidebar />
      <CommandMenuProvider area="admin">
        <SidebarInset className="h-svh overflow-hidden md:h-[calc(100svh-1rem)]">
          {children}
        </SidebarInset>
      </CommandMenuProvider>
      <OnboardingModal />
    </SidebarProvider>
  )
}
