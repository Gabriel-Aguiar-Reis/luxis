import { AuthSessionSync } from '@/components/auth/auth-session-sync'
import { OnboardingModal } from '@/components/onboarding/onboarding-modal'
import { ResellerSidebar } from '@/components/reseller-sidebar'
import { CommandMenuProvider } from '@/components/layout/command-menu'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'

export default function ResellerLayout({
  children
}: {
  children: React.ReactNode
}) {
  return (
    <SidebarProvider>
      <AuthSessionSync expectedRole="RESELLER" redirectTo="/login" />
      <ResellerSidebar />
      <CommandMenuProvider area="reseller">
        <SidebarInset className="h-svh overflow-hidden md:h-[calc(100svh-1rem)]">
          {children}
        </SidebarInset>
      </CommandMenuProvider>
      <OnboardingModal />
    </SidebarProvider>
  )
}
