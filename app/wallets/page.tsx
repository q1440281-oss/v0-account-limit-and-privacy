'use client'

import { useEffect, useState } from 'react'
import { useAccountStore } from '@/lib/store/account-store'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency } from '@/lib/format'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Wallet, Plus, CreditCard, Banknote, Building2 } from 'lucide-react'
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field'

interface WalletData {
  id: string
  name: string
  balance: number
  currency: string
  created_at: string
}

const walletIcons: Record<string, React.ElementType> = {
  cash: Banknote,
  bank: Building2,
  card: CreditCard,
  default: Wallet,
}

function getWalletIcon(name: string): React.ElementType {
  const lowerName = name.toLowerCase()
  if (lowerName.includes('cash') || lowerName.includes('tunai')) return walletIcons.cash
  if (lowerName.includes('bank') || lowerName.includes('bca') || lowerName.includes('mandiri') || lowerName.includes('bri')) return walletIcons.bank
  if (lowerName.includes('card') || lowerName.includes('credit') || lowerName.includes('kartu')) return walletIcons.card
  return walletIcons.default
}

export default function WalletsPage() {
  const { currentAccount } = useAccountStore()
  const [wallets, setWallets] = useState<WalletData[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [newWalletName, setNewWalletName] = useState('')
  const [newWalletBalance, setNewWalletBalance] = useState('')
  const [creating, setCreating] = useState(false)

  const fetchWallets = async () => {
    setLoading(true)
    const supabase = createClient()
    const { data } = await supabase
      .from('wallets')
      .select('*')
      .eq('account_id', currentAccount.id)
      .order('created_at', { ascending: true })

    if (data) {
      setWallets(data)
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchWallets()
  }, [currentAccount.id])

  const handleCreateWallet = async () => {
    if (!newWalletName.trim()) return

    setCreating(true)
    const supabase = createClient()
    const { error } = await supabase.from('wallets').insert({
      account_id: currentAccount.id,
      name: newWalletName.trim(),
      balance: parseFloat(newWalletBalance) || 0,
      currency: 'IDR',
    })

    if (!error) {
      setNewWalletName('')
      setNewWalletBalance('')
      setDialogOpen(false)
      fetchWallets()
    }
    setCreating(false)
  }

  const totalBalance = wallets.reduce((sum, w) => sum + Number(w.balance), 0)

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Dompet</h1>
          <p className="text-sm text-muted-foreground md:text-base">
            Kelola dompet dan pantau saldo Anda
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="w-full sm:w-auto">
              <Plus className="mr-2 h-4 w-4" />
              Tambah Dompet
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Buat Dompet Baru</DialogTitle>
              <DialogDescription>
                Tambahkan dompet baru untuk melacak uang Anda.
              </DialogDescription>
            </DialogHeader>
            <FieldGroup className="py-4">
              <Field>
                <FieldLabel>Nama Dompet</FieldLabel>
                <Input
                  placeholder="contoh: Tunai, Bank BCA, Tabungan"
                  value={newWalletName}
                  onChange={(e) => setNewWalletName(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>Saldo Awal (IDR)</FieldLabel>
                <Input
                  type="number"
                  placeholder="0"
                  value={newWalletBalance}
                  onChange={(e) => setNewWalletBalance(e.target.value)}
                />
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button onClick={handleCreateWallet} disabled={creating || !newWalletName.trim()}>
                {creating ? 'Membuat...' : 'Buat Dompet'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Total Balance Card */}
      <Card className="bg-gradient-to-br from-primary/10 to-primary/5">
        <CardHeader>
          <CardTitle className="text-lg">Total Saldo</CardTitle>
          <CardDescription>Saldo gabungan dari semua dompet</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold md:text-4xl">
            {loading ? '...' : formatCurrency(totalBalance)}
          </div>
        </CardContent>
      </Card>

      {/* Wallets Grid */}
      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 md:gap-4">
          {[1, 2].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="pb-3">
                <div className="h-4 w-24 rounded bg-muted" />
              </CardHeader>
              <CardContent>
                <div className="h-8 w-32 rounded bg-muted" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : wallets.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Wallet className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">Belum ada dompet</h3>
            <p className="mb-4 text-center text-sm text-muted-foreground">
              Buat dompet pertama Anda untuk mulai melacak keuangan
            </p>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Tambah Dompet
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 md:gap-4">
          {wallets.map((wallet) => {
            const Icon = getWalletIcon(wallet.name)
            return (
              <Card key={wallet.id} className="transition-shadow hover:shadow-md">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-base font-medium">{wallet.name}</CardTitle>
                  <Icon className="h-5 w-5 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{formatCurrency(Number(wallet.balance))}</div>
                  <p className="text-xs text-muted-foreground">{wallet.currency}</p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
