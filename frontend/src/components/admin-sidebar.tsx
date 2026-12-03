'use client'

import * as React from 'react'
import {
  ArrowLeftRight,
  BarChart3,
  Box,
  CircleHelp,
  Cog,
  FileBox,
  LogOut,
  PackageOpen,
  ShoppingBag,
  Sparkle,
  Store,
  Truck,
  Undo2,
  Users
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar
} from '@/components/ui/sidebar'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { Link, usePathname, useRouter } from '@/lib/i18n/navigation'
import { useAuthStore } from '@/stores/use-auth-store'
import { useGetUsers } from '@/hooks/use-users'
import { Badge } from '@/components/ui/badge'
import { useGetTransfers } from '@/hooks/use-transfers'
import { useGetReturns } from '@/hooks/use-returns'
import { useGetShipments } from '@/hooks/use-shipments'
import { useGetSales } from '@/hooks/use-sales'
import { useGetPasswordResetRequests } from '@/hooks/use-password-reset-requests'
import { can } from '@/lib/permissions'

type NavItem = {
  title: string
  url: string
  icon: React.ComponentType<{ className?: string }>
  isActive: boolean
  /** Quantidade de pendências; o selo fica visível enquanto for maior que 0. */
  pendingCount?: number
}

type NavGroup = {
  key: string
  label?: string
  items: NavItem[]
}

export function AdminSidebar({
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  const router = useRouter()
  const pathname = usePathname()
  const t = useTranslations('Common')
  const tSidebar = useTranslations('AdminSidebar')

  const tProducts = useTranslations('Admin-Products')
  const tUsers = useTranslations('Admin-Users')
  const tSales = useTranslations('Admin-Sales')
  const tBatches = useTranslations('Admin-Batches')
  const tSuppliers = useTranslations('Admin-Suppliers')
  const tShipments = useTranslations('Admin-Shipments')
  const tReturns = useTranslations('Admin-Returns')
  const tTransfers = useTranslations('Admin-Transfers')
  const tModels = useTranslations('Admin-Models')

  const { logout, user } = useAuthStore()
  const { setOpenMobile } = useSidebar()
  const role = user?.role
  const canApprove = can(role, 'update', 'user')
  const canSeePasswordResets = can(role, 'read', 'passwordReset')

  const { data: users } = useGetUsers()
  const { data: transfers } = useGetTransfers()
  const { data: returns } = useGetReturns()
  const { data: shipments } = useGetShipments()
  const { data: sales } = useGetSales()
  const { data: passwordRequests } = useGetPasswordResetRequests({
    enabled: canSeePasswordResets
  })

  const countPending = <T extends { status?: string }>(list?: T[] | null) =>
    list?.filter((item) => item.status === 'PENDING').length ?? 0

  // Só quem pode agir (administradora) vê pendência de aprovação de usuárias.
  const pendingUsersCount = canApprove
    ? countPending(users) + countPending(passwordRequests)
    : 0
  const pendingReturnsCount = countPending(returns)
  const pendingTransfersCount = countPending(transfers)
  const pendingShipmentsCount = countPending(shipments)
  const pendingSalesCount = countPending(sales)

  const handleLogout = () => {
    logout()
    toast.success(t('LogoutSuccess'))
    router.push('/admin-login')
  }

  const groups: NavGroup[] = [
    {
      key: 'main',
      items: [
        {
          title: t('Dashboard'),
          url: '/home',
          icon: BarChart3,
          isActive: pathname === '/home' || pathname.endsWith('/home')
        }
      ]
    },
    {
      key: 'registers',
      label: tSidebar('groupRegisters'),
      items: [
        {
          title: tSuppliers('title'),
          url: '/home/suppliers',
          icon: Store,
          isActive: pathname.includes('/home/suppliers')
        },
        {
          title: tModels('title'),
          url: '/home/models',
          icon: FileBox,
          isActive: pathname.includes('/home/models')
        },
        {
          title: tBatches('title'),
          url: '/home/batches',
          icon: PackageOpen,
          isActive: pathname.includes('/home/batches')
        },
        {
          title: tProducts('title'),
          url: '/home/products',
          icon: Box,
          isActive: pathname.includes('/home/products')
        }
      ]
    },
    {
      key: 'resellers',
      label: tSidebar('groupResellers'),
      items: [
        {
          title: tShipments('title'),
          url: '/home/shipments',
          icon: Truck,
          isActive: pathname.includes('/home/shipments'),
          pendingCount: pendingShipmentsCount
        },
        {
          title: tSales('title'),
          url: '/home/sales',
          icon: ShoppingBag,
          isActive: pathname.includes('/home/sales'),
          pendingCount: pendingSalesCount
        },
        {
          title: tReturns('title'),
          url: '/home/returns',
          icon: Undo2,
          isActive: pathname.includes('/home/returns'),
          pendingCount: pendingReturnsCount
        },
        {
          title: tTransfers('title'),
          url: '/home/transfers',
          icon: ArrowLeftRight,
          isActive: pathname.includes('/home/transfers'),
          pendingCount: pendingTransfersCount
        }
      ]
    },
    {
      key: 'people',
      label: tSidebar('groupPeople'),
      items: [
        {
          title: tUsers('title'),
          url: '/home/users',
          icon: Users,
          isActive: pathname.includes('/home/users'),
          pendingCount: pendingUsersCount
        }
      ]
    }
  ]

  const closeMobileMenu = () => setOpenMobile(false)

  return (
    <Sidebar variant="inset" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/home" onClick={closeMobileMenu}>
                <div className="flex aspect-square border size-8 items-center justify-center rounded-lg">
                  <Sparkle
                    className="fill-primary dark:fill-foreground size-4 stroke-primary dark:stroke-foreground"
                    strokeWidth={1}
                  />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">Luxis</span>
                  <span className="truncate text-xs">{t('AdminArea')}</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarSeparator />
      <SidebarContent className="mt-2">
        {groups.map((group) => (
          <SidebarGroup key={group.key} className="py-1">
            {group.label && (
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      isActive={item.isActive}
                      className="min-h-11 md:min-h-8"
                    >
                      <Link
                        href={item.url as '/home'}
                        className="flex justify-between"
                        onClick={closeMobileMenu}
                      >
                        <div className="flex items-center gap-2">
                          <item.icon className="size-4" />
                          <span>{item.title}</span>
                        </div>
                        {(item.pendingCount ?? 0) > 0 && (
                          <Badge
                            className="bg-badge-6 text-badge-text-6 ml-2"
                            aria-label={`${tSidebar('pending')}: ${item.pendingCount}`}
                          >
                            {item.pendingCount}
                          </Badge>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarSeparator />
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              isActive={pathname.includes('/home/help')}
              className="min-h-11 md:min-h-8"
            >
              <Link href="/home/help" onClick={closeMobileMenu}>
                <CircleHelp className="size-4" />
                <span>{tSidebar('help')}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              isActive={pathname.includes('/home/settings')}
              className="min-h-11 md:min-h-8"
            >
              <Link href="/home/settings" onClick={closeMobileMenu}>
                <Cog className="size-4" />
                <span>{t('Settings')}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <Button
              variant="ghost"
              className="min-h-11 w-full justify-start md:min-h-9"
              onClick={handleLogout}
            >
              <LogOut className="mr-2 size-4" />
              <span>{t('Logout')}</span>
            </Button>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
