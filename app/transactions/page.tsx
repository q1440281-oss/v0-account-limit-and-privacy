'use client'

import { useEffect, useState } from 'react'
import { useAccountStore } from '@/lib/store/account-store'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency, formatDateTime } from '@/lib/format'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Plus, TrendingUp, TrendingDown, ArrowUpDown } from 'lucide-react'
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field'
import { MonthSelector, getMonthRange, formatMonthYear } from '@/components/month-selector'
import { cn } from '@/lib/utils'

interface Transaction {
  id: string
  type: 'income' | 'expense'
  category: string
  amount: number
  note: string | null
  transaction_date: string
  wallet_id: string
}

interface Wallet {
  id: string
  name: string
}

const incomeCategories = ['Salary', 'Freelance', 'Investment', 'Gift', 'Other']
const expenseCategories = ['Food', 'Transport', 'Shopping', 'Bills', 'Entertainment', 'Health', 'Education', 'Other']

export default function TransactionsPage() {
  const { currentAccount } = useAccountStore()
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [wallets, setWallets] = useState<Wallet[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [currentMonth, setCurrentMonth] = useState(new Date())
  
  // Form state
  const [txType, setTxType] = useState<'income' | 'expense'>('expense')
  const [txWallet, setTxWallet] = useState('')
  const [txCategory, setTxCategory] = useState('')
  const [txAmount, setTxAmount] = useState('')
  const [txNote, setTxNote] = useState('')

  const fetchData = async () => {
    setLoading(true)
    const supabase = createClient()
    const { start, end } = getMonthRange(currentMonth)

    const [txResult, walletResult] = await Promise.all([
      supabase
        .from('transactions')
        .select('*')
        .eq('account_id', currentAccount.id)
        .gte('transaction_date', start.toISOString())
        .lte('transaction_date', end.toISOString())
        .order('transaction_date', { ascending: false }),
      supabase
        .from('wallets')
        .select('id, name')
        .eq('account_id', currentAccount.id),
    ])

    if (txResult.data) setTransactions(txResult.data)
    if (walletResult.data) {
      setWallets(walletResult.data)
      if (walletResult.data.length > 0 && !txWallet) {
        setTxWallet(walletResult.data[0].id)
      }
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [currentAccount.id, currentMonth])

  const resetForm = () => {
    setTxType('expense')
    setTxCategory('')
    setTxAmount('')
    setTxNote('')
    if (wallets.length > 0) setTxWallet(wallets[0].id)
  }

  const handleCreateTransaction = async () => {
    if (!txWallet || !txCategory || !txAmount) return

    setCreating(true)
    const supabase = createClient()

    const amount = parseFloat(txAmount)
    const { error } = await supabase.from('transactions').insert({
      account_id: currentAccount.id,
      wallet_id: txWallet,
      type: txType,
      category: txCategory,
      amount,
      note: txNote || null,
      transaction_date: new Date().toISOString(),
    })

    if (!error) {
      // Update wallet balance
      const wallet = wallets.find((w) => w.id === txWallet)
      if (wallet) {
        const { data: currentWallet } = await supabase
          .from('wallets')
          .select('balance')
          .eq('id', txWallet)
          .single()

        if (currentWallet) {
          const newBalance =
            txType === 'income'
              ? Number(currentWallet.balance) + amount
              : Number(currentWallet.balance) - amount

          await supabase.from('wallets').update({ balance: newBalance }).eq('id', txWallet)
        }
      }

      resetForm()
      setDialogOpen(false)
      fetchData()
    }
    setCreating(false)
  }

  const categories = txType === 'income' ? incomeCategories : expenseCategories
  const incomeTotal = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + Number(t.amount), 0)
  const expenseTotal = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + Number(t.amount), 0)

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Transaksi</h1>
            <p className="text-sm text-muted-foreground md:text-base">
              Catat pemasukan dan pengeluaran Anda
            </p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="w-full sm:w-auto" disabled={wallets.length === 0}>
                <Plus className="mr-2 h-4 w-4" />
                Tambah Transaksi
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Transaksi Baru</DialogTitle>
                <DialogDescription>Catat pemasukan atau pengeluaran baru</DialogDescription>
              </DialogHeader>
              <FieldGroup className="py-4">
                <Field>
                  <FieldLabel>Tipe</FieldLabel>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant={txType === 'income' ? 'default' : 'outline'}
                      onClick={() => {
                        setTxType('income')
                        setTxCategory('')
                      }}
                      className={cn(txType === 'income' && 'bg-green-600 hover:bg-green-700')}
                    >
                      <TrendingUp className="mr-2 h-4 w-4" />
                      Pemasukan
                    </Button>
                    <Button
                      type="button"
                      variant={txType === 'expense' ? 'default' : 'outline'}
                      onClick={() => {
                        setTxType('expense')
                        setTxCategory('')
                      }}
                      className={cn(txType === 'expense' && 'bg-red-600 hover:bg-red-700')}
                    >
                      <TrendingDown className="mr-2 h-4 w-4" />
                      Pengeluaran
                    </Button>
                  </div>
                </Field>
                <Field>
                  <FieldLabel>Dompet</FieldLabel>
                  <Select value={txWallet} onValueChange={setTxWallet}>
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih dompet" />
                    </SelectTrigger>
                    <SelectContent>
                      {wallets.map((wallet) => (
                        <SelectItem key={wallet.id} value={wallet.id}>
                          {wallet.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel>Kategori</FieldLabel>
                  <Select value={txCategory} onValueChange={setTxCategory}>
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih kategori" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel>Jumlah (IDR)</FieldLabel>
                  <Input
                    type="number"
                    placeholder="0"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel>Catatan (Opsional)</FieldLabel>
                  <Textarea
                    placeholder="Tambahkan catatan..."
                    value={txNote}
                    onChange={(e) => setTxNote(e.target.value)}
                    rows={2}
                  />
                </Field>
              </FieldGroup>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Batal
                </Button>
                <Button
                  onClick={handleCreateTransaction}
                  disabled={creating || !txWallet || !txCategory || !txAmount}
                >
                  {creating ? 'Menyimpan...' : 'Simpan'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        
        {/* Month Selector */}
        <div className="flex justify-start">
          <MonthSelector currentMonth={currentMonth} onMonthChange={setCurrentMonth} />
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-3 md:gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Pemasukan</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-green-600 md:text-2xl">
              {formatCurrency(incomeTotal)}
            </div>
            <p className="text-xs text-muted-foreground">{formatMonthYear(currentMonth)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Pengeluaran</CardTitle>
            <TrendingDown className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-red-600 md:text-2xl">
              {formatCurrency(expenseTotal)}
            </div>
            <p className="text-xs text-muted-foreground">{formatMonthYear(currentMonth)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sisa</CardTitle>
            <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div
              className={cn(
                'text-xl font-bold md:text-2xl',
                incomeTotal - expenseTotal >= 0 ? 'text-green-600' : 'text-red-600'
              )}
            >
              {formatCurrency(incomeTotal - expenseTotal)}
            </div>
            <p className="text-xs text-muted-foreground">{formatMonthYear(currentMonth)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Transactions List */}
      <Card>
        <CardHeader>
          <CardTitle>Daftar Transaksi</CardTitle>
          <CardDescription>Transaksi bulan {formatMonthYear(currentMonth)}</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex animate-pulse items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-muted" />
                    <div>
                      <div className="mb-1 h-4 w-20 rounded bg-muted" />
                      <div className="h-3 w-16 rounded bg-muted" />
                    </div>
                  </div>
                  <div className="h-5 w-24 rounded bg-muted" />
                </div>
              ))}
            </div>
          ) : transactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ArrowUpDown className="mb-4 h-12 w-12 text-muted-foreground" />
              <h3 className="mb-2 text-lg font-semibold">Belum ada transaksi</h3>
              <p className="mb-4 text-sm text-muted-foreground">
                {wallets.length === 0
                  ? 'Buat dompet terlebih dahulu untuk mulai mencatat transaksi'
                  : `Belum ada transaksi di bulan ${formatMonthYear(currentMonth)}`}
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {transactions.map((tx) => {
                const wallet = wallets.find((w) => w.id === tx.wallet_id)
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          'flex h-10 w-10 items-center justify-center rounded-full',
                          tx.type === 'income'
                            ? 'bg-green-100 text-green-600 dark:bg-green-900/30'
                            : 'bg-red-100 text-red-600 dark:bg-red-900/30'
                        )}
                      >
                        {tx.type === 'income' ? (
                          <TrendingUp className="h-5 w-5" />
                        ) : (
                          <TrendingDown className="h-5 w-5" />
                        )}
                      </div>
                      <div>
                        <div className="font-medium">{tx.category}</div>
                        <div className="text-xs text-muted-foreground">
                          {wallet?.name} • {formatDateTime(tx.transaction_date)}
                        </div>
                        {tx.note && (
                          <div className="mt-0.5 text-xs text-muted-foreground">{tx.note}</div>
                        )}
                      </div>
                    </div>
                    <div
                      className={cn(
                        'font-semibold',
                        tx.type === 'income' ? 'text-green-600' : 'text-red-600'
                      )}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(Number(tx.amount))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
