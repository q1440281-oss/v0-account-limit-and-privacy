'use client'

import { useEffect, useState } from 'react'
import { useAccountStore, hasZaiFeatures } from '@/lib/store/account-store'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency, formatPercentage } from '@/lib/format'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Wallet, TrendingUp, TrendingDown, ArrowUpDown, Bitcoin, PieChart } from 'lucide-react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
} from 'recharts'

interface WalletData {
  id: string
  name: string
  balance: number
  currency: string
}

interface TransactionSummary {
  income: number
  expense: number
}

// Sample chart data
const monthlyData = [
  { month: 'Jan', income: 8500000, expense: 6200000 },
  { month: 'Feb', income: 9200000, expense: 7100000 },
  { month: 'Mar', income: 7800000, expense: 5800000 },
  { month: 'Apr', income: 10500000, expense: 8200000 },
  { month: 'May', income: 9800000, expense: 7500000 },
  { month: 'Jun', income: 11200000, expense: 8800000 },
]

const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))']

export default function DashboardPage() {
  const { currentAccount } = useAccountStore()
  const [wallets, setWallets] = useState<WalletData[]>([])
  const [summary, setSummary] = useState<TransactionSummary>({ income: 0, expense: 0 })
  const [loading, setLoading] = useState(true)
  const isZai = hasZaiFeatures(currentAccount)

  useEffect(() => {
    async function fetchData() {
      setLoading(true)
      const supabase = createClient()

      // Fetch wallets
      const { data: walletData } = await supabase
        .from('wallets')
        .select('*')
        .eq('account_id', currentAccount.id)

      if (walletData) {
        setWallets(walletData)
      }

      // Fetch transaction summary
      const { data: transactionData } = await supabase
        .from('transactions')
        .select('type, amount')
        .eq('account_id', currentAccount.id)

      if (transactionData) {
        const incomeTotal = transactionData
          .filter((t) => t.type === 'income')
          .reduce((sum, t) => sum + Number(t.amount), 0)
        const expenseTotal = transactionData
          .filter((t) => t.type === 'expense')
          .reduce((sum, t) => sum + Number(t.amount), 0)
        setSummary({ income: incomeTotal, expense: expenseTotal })
      }

      setLoading(false)
    }

    fetchData()
  }, [currentAccount.id])

  const totalBalance = wallets.reduce((sum, w) => sum + Number(w.balance), 0)
  const netFlow = summary.income - summary.expense
  const flowPercentage = summary.income > 0 ? ((netFlow / summary.income) * 100) : 0

  const pieData = wallets.map((w) => ({
    name: w.name,
    value: Number(w.balance),
  }))

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Dashboard</h1>
        <p className="text-sm text-muted-foreground md:text-base">
          Welcome back, {currentAccount.name}! Here&apos;s your financial overview.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 md:gap-4">
        {/* Total Balance */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Balance</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold md:text-2xl">
              {loading ? '...' : formatCurrency(totalBalance)}
            </div>
            <p className="text-xs text-muted-foreground">
              Across {wallets.length} wallet{wallets.length !== 1 ? 's' : ''}
            </p>
          </CardContent>
        </Card>

        {/* Income */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Income</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-green-600 md:text-2xl">
              {loading ? '...' : formatCurrency(summary.income)}
            </div>
            <p className="text-xs text-muted-foreground">This period</p>
          </CardContent>
        </Card>

        {/* Expenses */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Expenses</CardTitle>
            <TrendingDown className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-red-600 md:text-2xl">
              {loading ? '...' : formatCurrency(summary.expense)}
            </div>
            <p className="text-xs text-muted-foreground">This period</p>
          </CardContent>
        </Card>

        {/* Net Flow */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Net Flow</CardTitle>
            <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-xl font-bold md:text-2xl ${netFlow >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {loading ? '...' : formatCurrency(netFlow)}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatPercentage(flowPercentage)} of income
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ZAI-only Quick Stats */}
      {isZai && (
        <div className="grid gap-3 sm:grid-cols-2 md:gap-4">
          <Card className="border-chart-1/30 bg-chart-1/5">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">BTC Holdings</CardTitle>
              <Bitcoin className="h-4 w-4 text-chart-1" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold md:text-2xl">0.00000000 BTC</div>
              <p className="text-xs text-muted-foreground">Start investing in Bitcoin</p>
            </CardContent>
          </Card>

          <Card className="border-chart-2/30 bg-chart-2/5">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Portfolio Value</CardTitle>
              <PieChart className="h-4 w-4 text-chart-2" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-bold md:text-2xl">{formatCurrency(0)}</div>
              <p className="text-xs text-muted-foreground">Diversify your investments</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Charts Section */}
      <div className="grid gap-4 lg:grid-cols-7 md:gap-6">
        {/* Income vs Expense Chart */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Income vs Expenses</CardTitle>
            <CardDescription>Monthly comparison for the last 6 months</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] md:h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-5))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--chart-5))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" className="text-xs" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis className="text-xs" tick={{ fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(v) => `${(v / 1000000).toFixed(0)}M`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                    formatter={(value: number) => [formatCurrency(value), '']}
                  />
                  <Area
                    type="monotone"
                    dataKey="income"
                    stroke="hsl(var(--chart-2))"
                    fillOpacity={1}
                    fill="url(#colorIncome)"
                    name="Income"
                  />
                  <Area
                    type="monotone"
                    dataKey="expense"
                    stroke="hsl(var(--chart-5))"
                    fillOpacity={1}
                    fill="url(#colorExpense)"
                    name="Expenses"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Wallet Distribution */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Wallet Distribution</CardTitle>
            <CardDescription>Balance across your wallets</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[200px] md:h-[250px]">
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {pieData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                      }}
                      formatter={(value: number) => [formatCurrency(value), '']}
                    />
                  </RechartsPieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  No wallet data
                </div>
              )}
            </div>
            <div className="mt-4 space-y-2">
              {pieData.map((wallet, index) => (
                <div key={wallet.name} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    />
                    <span>{wallet.name}</span>
                  </div>
                  <span className="font-medium">{formatCurrency(wallet.value)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
