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
import { Plus, PiggyBank, AlertTriangle } from 'lucide-react'
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field'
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
  const [creating, setCreating] = useState(false)
  const [newCategory, setNewCategory] = useState('')
  const [newLimit, setNewLimit] = useState('')

  const fetchData = async () => {
    setLoading(true)
    const supabase = createClient()

    // Fetch budgets
    const { data: budgetData } = await supabase
      .from('budgets')
      .select('*')
      .eq('account_id', currentAccount.id)
      .order('category')

    if (budgetData) setBudgets(budgetData)

    // Fetch current month spending by category
    const startOfMonth = new Date()
    startOfMonth.setDate(1)
    startOfMonth.setHours(0, 0, 0, 0)

    const { data: txData } = await supabase
      .from('transactions')
      .select('category, amount')
      .eq('account_id', currentAccount.id)
      .eq('type', 'expense')
      .gte('transaction_date', startOfMonth.toISOString())

    if (txData) {
      const spendingMap: SpendingByCategory = {}
      txData.forEach((tx) => {
        spendingMap[tx.category] = (spendingMap[tx.category] || 0) + Number(tx.amount)
      })
      setSpending(spendingMap)
    }

    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [currentAccount.id])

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

  const existingCategories = budgets.map((b) => b.category)
  const availableCategories = budgetCategories.filter((c) => !existingCategories.includes(c))

  const totalBudget = budgets.reduce((sum, b) => sum + Number(b.monthly_limit), 0)
  const totalSpent = Object.values(spending).reduce((sum, v) => sum + v, 0)

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Budget</h1>
          <p className="text-sm text-muted-foreground md:text-base">
            Set spending limits and track your budget
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="w-full sm:w-auto" disabled={availableCategories.length === 0}>
              <Plus className="mr-2 h-4 w-4" />
              Add Budget
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create Budget</DialogTitle>
              <DialogDescription>Set a monthly spending limit for a category</DialogDescription>
            </DialogHeader>
            <FieldGroup className="py-4">
              <Field>
                <FieldLabel>Category</FieldLabel>
                <Select value={newCategory} onValueChange={setNewCategory}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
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
                <FieldLabel>Monthly Limit (IDR)</FieldLabel>
                <Input
                  type="number"
                  placeholder="e.g., 2000000"
                  value={newLimit}
                  onChange={(e) => setNewLimit(e.target.value)}
                />
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleCreateBudget}
                disabled={creating || !newCategory || !newLimit}
              >
                {creating ? 'Creating...' : 'Create Budget'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Overview Card */}
      <Card className="bg-gradient-to-br from-primary/10 to-primary/5">
        <CardHeader>
          <CardTitle className="text-lg">Monthly Overview</CardTitle>
          <CardDescription>Your total budget vs spending this month</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-3xl font-bold md:text-4xl">{formatCurrency(totalSpent)}</div>
              <div className="text-sm text-muted-foreground">
                of {formatCurrency(totalBudget)} budget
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
                    ? `Over by ${formatCurrency(totalSpent - totalBudget)}`
                    : `${formatCurrency(totalBudget - totalSpent)} remaining`}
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
            <h3 className="mb-2 text-lg font-semibold">No budgets set</h3>
            <p className="mb-4 text-center text-sm text-muted-foreground">
              Create budgets to track your spending by category
            </p>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Budget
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
                  {isOverBudget && <AlertTriangle className="h-4 w-4 text-red-500" />}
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
                      ? `Over by ${formatCurrency(spent - Number(budget.monthly_limit))}`
                      : `${formatCurrency(Number(budget.monthly_limit) - spent)} remaining`}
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
