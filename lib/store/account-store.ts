'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type AccountType = 'zai' | 'uut'

export interface Account {
  id: string
  name: string
  type: AccountType
  currency: string
}

// Predefined accounts - these match the database records
export const ACCOUNTS: Account[] = [
  {
    id: '00000000-0000-0000-0000-000000000001',
    name: 'Zai',
    type: 'zai',
    currency: 'IDR',
  },
  {
    id: '00000000-0000-0000-0000-000000000002',
    name: 'Uut',
    type: 'uut',
    currency: 'IDR',
  },
]

interface AccountState {
  currentAccount: Account
  setCurrentAccount: (account: Account) => void
  switchAccount: () => void
}

export const useAccountStore = create<AccountState>()(
  persist(
    (set, get) => ({
      currentAccount: ACCOUNTS[0], // Default to Zai
      setCurrentAccount: (account) => set({ currentAccount: account }),
      switchAccount: () => {
        const current = get().currentAccount
        const next = ACCOUNTS.find((a) => a.id !== current.id) || ACCOUNTS[0]
        set({ currentAccount: next })
      },
    }),
    {
      name: 'account-storage',
    }
  )
)

// Helper to check if current account has access to ZAI-only features
export const hasZaiFeatures = (account: Account): boolean => {
  return account.type === 'zai'
}
