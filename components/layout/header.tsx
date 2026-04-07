'use client'

import { useState } from 'react'
import { useAccountStore, ACCOUNTS, type Account } from '@/lib/store/account-store'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Menu, Moon, Sun, User, Users } from 'lucide-react'

interface HeaderProps {
  onMenuClick?: () => void
}

export function Header({ onMenuClick }: HeaderProps) {
  const { currentAccount, setCurrentAccount } = useAccountStore()
  const { theme, setTheme } = useTheme()
  const [accountDialogOpen, setAccountDialogOpen] = useState(false)

  const handleAccountSelect = (account: Account) => {
    setCurrentAccount(account)
    setAccountDialogOpen(false)
  }

  return (
    <header className="sticky top-0 z-50 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:h-16 md:px-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={onMenuClick}
        >
          <Menu className="h-5 w-5" />
          <span className="sr-only">Toggle menu</span>
        </Button>
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <span className="text-sm font-bold">F</span>
          </div>
          <span className="hidden text-lg font-semibold md:inline-block">
            Financial Dashboard
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1 md:gap-2">
        {/* Account Switcher */}
        <Dialog open={accountDialogOpen} onOpenChange={setAccountDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-2">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline-block">Change Account</span>
              <span className="inline-block sm:hidden">{currentAccount.name}</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Switch Account</DialogTitle>
              <DialogDescription>
                Select an account to switch to. Zai has full access including BTC and Portfolio features.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 py-4">
              {ACCOUNTS.map((account) => (
                <button
                  key={account.id}
                  onClick={() => handleAccountSelect(account)}
                  className={`flex items-center gap-4 rounded-lg border p-4 text-left transition-colors hover:bg-accent ${
                    currentAccount.id === account.id
                      ? 'border-primary bg-accent'
                      : 'border-border'
                  }`}
                >
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-full ${
                      account.type === 'zai'
                        ? 'bg-chart-1 text-white'
                        : 'bg-chart-2 text-white'
                    }`}
                  >
                    <User className="h-6 w-6" />
                  </div>
                  <div className="flex-1">
                    <div className="font-medium">{account.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {account.type === 'zai'
                        ? 'Full access (BTC, Portfolio)'
                        : 'Standard access'}
                    </div>
                  </div>
                  {currentAccount.id === account.id && (
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-4 w-4"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </DialogContent>
        </Dialog>

        {/* Theme Toggle */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
              <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
              <span className="sr-only">Toggle theme</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setTheme('light')}>
              Light
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme('dark')}>
              Dark
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme('system')}>
              System
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
