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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Plus, PiggyBank, AlertTriangle, Pencil } from 'lucide-react'
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field'
import { MonthSelector, getMonthRange, formatMonthYear } from '@/components/month-selector'
import { cn } from '@/lib/utils'

interface Budget {
  id: string
  category: string
  monthly_limit: number
  currency: string
}

interface SpendingByCategory {
  [category: string]: number
}

const budgetCategories = [
  'Food',
  'Transport',
  'Shopping',
  'Bills',
  'Entertainment',
  'Health',
  'Education',
  'Other',
]

export default function BudgetPage() {
  const { currentAccount } = useAccountStore()
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [spending, setSpending] = useState<SpendingByCategory>({})
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newCategory, setNewCategory] = useState('')
  const [newLimit, setNewLimit] = useState('')
  const [currentMonth, setCurrentMonth] = useState(new Date())
  
  // Edit state
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null)
  const [editLimit, setEditLimit] = useState('')

  const fetchData = async () => {
    setLoading(true)
    const supabase = createClient()

    // Fetch budgets (same for all months)
    const { data: budgetData } = await supabase
      .from('budgets')
      .select('*')
      .eq('account_id', currentAccount.id)
      .order('category')

    if (budgetData) setBudgets(budgetData)

    // Fetch spending for selected month only
    const { start, end } = getMonthRange(currentMonth)

    const { data: txData } = await supabase
      .from('transactions')
      .select('category, amount')
      .eq('account_id', currentAccount.id)
      .eq('type', 'expense')
      .gte('transaction_date', start.toISOString())
      .lte('transaction_date', end.toISOString())

    if (txData) {
      const spendingMap: SpendingByCategory = {}
      txData.forEach((tx) => {
        spendingMap[tx.category] = (spendingMap[tx.category] || 0) + Number(tx.amount)
      })
      setSpending(spendingMap)
    } else {
      setSpending({})
    }

    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [currentAccount.id, currentMonth])

  const handleCreateBudget = async () => {
    if (!newCategory || !newLimit) return

    setCreating(true)
    const supabase = createClient()
    const { error } = await supabase.from('budgets').insert({
      account_id: currentAccount.id,
      category: newCategory,
      monthly_limit: parseFloat(newLimit),
      currency: 'IDR',
    })

    if (!error) {
      setNewCategory('')
      setNewLimit('')
      setDialogOpen(false)
      fetchData()
    }
    setCreating(false)
  }

  const handleEditBudget = async () => {
    if (!editingBudget || !editLimit) return

    setCreating(true)
    const supabase = createClient()
    const { error } = await supabase
      .from('budgets')
      .update({ monthly_limit: parseFloat(editLimit) })
      .eq('id', editingBudget.id)

    if (!error) {
      setEditingBudget(null)
      setEditLimit('')
      setEditDialogOpen(false)
      fetchData()
    }
    setCreating(false)
  }

  const openEditDialog = (budget: Budget) => {
    setEditingBudget(budget)
    setEditLimit(budget.monthly_limit.toString())
    setEditDialogOpen(true)
  }

  const existingCategories = budgets.map((b) => b.category)
  const availableCategories = budgetCategories.filter((c) => !existingCategories.includes(c))

  const totalBudget = budgets.reduce((sum, b) => sum + Number(b.monthly_limit), 0)
  const totalSpent = Object.values(spending).reduce((sum, v) => sum + v, 0)

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Anggaran</h1>
            <p className="text-sm text-muted-foreground md:text-base">
              Atur batas pengeluaran dan pantau anggaran Anda
            </p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="w-full sm:w-auto" disabled={availableCategories.length === 0}>
                <Plus className="mr-2 h-4 w-4" />
                Tambah Anggaran
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Buat Anggaran</DialogTitle>
                <DialogDescription>Atur batas pengeluaran bulanan untuk kategori</DialogDescription>
              </DialogHeader>
              <FieldGroup className="py-4">
                <Field>
                  <FieldLabel>Kategori</FieldLabel>
                  <Select value={newCategory} onValueChange={setNewCategory}>
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih kategori" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableCategories.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel>Batas Bulanan (IDR)</FieldLabel>
                  <Input
                    type="number"
                    placeholder="contoh: 2000000"
                    value={newLimit}
                    onChange={(e) => setNewLimit(e.target.value)}
                  />
                </Field>
              </FieldGroup>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Batal
                </Button>
                <Button
                  onClick={handleCreateBudget}
                  disabled={creating || !newCategory || !newLimit}
                >
                  {creating ? 'Membuat...' : 'Buat Anggaran'}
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

      {/* Edit Budget Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Anggaran</DialogTitle>
            <DialogDescription>
              Ubah batas anggaran untuk kategori {editingBudget?.category}
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="py-4">
            <Field>
              <FieldLabel>Batas Bulanan (IDR)</FieldLabel>
              <Input
                type="number"
                placeholder="contoh: 2000000"
                value={editLimit}
                onChange={(e) => setEditLimit(e.target.value)}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleEditBudget}
              disabled={creating || !editLimit}
            >
              {creating ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Overview Card */}
      <Card className="bg-gradient-to-br from-primary/10 to-primary/5">
        <CardHeader>
          <CardTitle className="text-lg">Ringkasan Bulanan</CardTitle>
          <CardDescription>Total anggaran vs pengeluaran bulan {formatMonthYear(currentMonth)}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-3xl font-bold md:text-4xl">{formatCurrency(totalSpent)}</div>
              <div className="text-sm text-muted-foreground">
                dari {formatCurrency(totalBudget)} anggaran
              </div>
            </div>
            {totalBudget > 0 && (
              <div className="text-right">
                <span
                  className={cn(
                    'text-lg font-semibold',
                    totalSpent > totalBudget ? 'text-red-600' : 'text-green-600'
                  )}
                >
                  {totalSpent > totalBudget
                    ? `Melebihi ${formatCurrency(totalSpent - totalBudget)}`
                    : `Sisa ${formatCurrency(totalBudget - totalSpent)}`}
                </span>
              </div>
            )}
          </div>
          {totalBudget > 0 && (
            <Progress
              value={Math.min((totalSpent / totalBudget) * 100, 100)}
              className={cn('h-3', totalSpent > totalBudget && '[&>[data-slot=progress-indicator]]:bg-red-500')}
            />
          )}
        </CardContent>
      </Card>

      {/* Info Banner */}
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="py-3">
          <p className="text-sm text-muted-foreground">
            <strong>Catatan:</strong> Batas anggaran berlaku sama untuk setiap bulan. Klik tombol edit pada kartu anggaran untuk mengubah batas.
          </p>
        </CardContent>
      </Card>

      {/* Budget List */}
      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 md:gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="pb-2">
                <div className="h-4 w-20 rounded bg-muted" />
              </CardHeader>
              <CardContent>
                <div className="mb-2 h-6 w-32 rounded bg-muted" />
                <div className="h-2 rounded bg-muted" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : budgets.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <PiggyBank className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">Belum ada anggaran</h3>
            <p className="mb-4 text-center text-sm text-muted-foreground">
              Buat anggaran untuk memantau pengeluaran per kategori
            </p>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Tambah Anggaran
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 md:gap-4">
          {budgets.map((budget) => {
            const spent = spending[budget.category] || 0
            const percentage = (spent / Number(budget.monthly_limit)) * 100
            const isOverBudget = percentage > 100
            const isNearLimit = percentage > 80 && !isOverBudget

            return (
              <Card
                key={budget.id}
                className={cn(
                  'transition-shadow hover:shadow-md',
                  isOverBudget && 'border-red-500/50',
                  isNearLimit && 'border-yellow-500/50'
                )}
              >
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-base font-medium">{budget.category}</CardTitle>
                  <div className="flex items-center gap-2">
                    {isOverBudget && <AlertTriangle className="h-4 w-4 text-red-500" />}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEditDialog(budget)}
                    >
                      <Pencil className="h-4 w-4" />
                      <span className="sr-only">Edit anggaran</span>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="mb-2 flex items-end justify-between">
                    <span className="text-xl font-bold">{formatCurrency(spent)}</span>
                    <span className="text-sm text-muted-foreground">
                      / {formatCurrency(Number(budget.monthly_limit))}
                    </span>
                  </div>
                  <Progress
                    value={Math.min(percentage, 100)}
                    className={cn(
                      'h-2',
                      isOverBudget && '[&>[data-slot=progress-indicator]]:bg-red-500',
                      isNearLimit && '[&>[data-slot=progress-indicator]]:bg-yellow-500'
                    )}
                  />
                  <div className="mt-2 text-xs text-muted-foreground">
                    {isOverBudget
                      ? `Melebihi ${formatCurrency(spent - Number(budget.monthly_limit))}`
                      : `Sisa ${formatCurrency(Number(budget.monthly_limit) - spent)}`}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
