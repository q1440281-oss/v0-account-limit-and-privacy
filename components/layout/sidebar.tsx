'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAccountStore, hasZaiFeatures } from '@/lib/store/account-store'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  Wallet,
  ArrowUpDown,
  PiggyBank,
  Bitcoin,
  PieChart,
  Settings,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

interface SidebarProps {
  open?: boolean
  onClose?: () => void
}

const baseNavItems = [
  {
    title: 'Dashboard',
    href: '/',
    icon: LayoutDashboard,
    zaiOnly: false,
  },
  {
    title: 'Wallets',
    href: '/wallets',
    icon: Wallet,
    zaiOnly: false,
  },
  {
    title: 'Transactions',
    href: '/transactions',
    icon: ArrowUpDown,
    zaiOnly: false,
  },
  {
    title: 'Budget',
    href: '/budget',
    icon: PiggyBank,
    zaiOnly: false,
  },
  {
    title: 'BTC',
    href: '/btc',
    icon: Bitcoin,
    zaiOnly: true,
  },
  {
    title: 'Portfolio',
    href: '/portfolio',
    icon: PieChart,
    zaiOnly: true,
  },
  {
    title: 'Pengaturan',
    href: '/settings',
    icon: Settings,
    zaiOnly: false,
  },
]

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname()
  const { currentAccount } = useAccountStore()
  const isZai = hasZaiFeatures(currentAccount)

  const navItems = baseNavItems.filter((item) => !item.zaiOnly || isZai)

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm md:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed left-0 top-14 z-40 flex h-[calc(100vh-3.5rem)] w-64 flex-col border-r border-border bg-sidebar transition-transform duration-300 md:top-16 md:h-[calc(100vh-4rem)] md:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Mobile close button */}
        <div className="flex items-center justify-between border-b border-sidebar-border p-4 md:hidden">
          <span className="font-semibold text-sidebar-foreground">Menu</span>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Account badge */}
        <div className="border-b border-sidebar-border p-4">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-full text-white',
                isZai ? 'bg-chart-1' : 'bg-chart-2'
              )}
            >
              <span className="text-lg font-bold">
                {currentAccount.name.charAt(0)}
              </span>
            </div>
            <div>
              <div className="font-medium text-sidebar-foreground">
                {currentAccount.name}
              </div>
              <div className="text-xs text-sidebar-foreground/70">
                {isZai ? 'Full Access' : 'Standard'}
              </div>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const isActive = pathname === item.href
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                )}
              >
                <item.icon className="h-5 w-5" />
                {item.title}
                {item.zaiOnly && (
                  <span className="ml-auto rounded bg-chart-1/20 px-1.5 py-0.5 text-[10px] font-medium text-chart-1">
                    ZAI
                  </span>
                )}
              </Link>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-sidebar-border p-4">
          <p className="text-xs text-sidebar-foreground/60">
            Financial Dashboard v1.0
          </p>
        </div>
      </aside>
    </>
  )
}
