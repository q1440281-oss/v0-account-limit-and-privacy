'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAccountStore, hasZaiFeatures } from '@/lib/store/account-store'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency, formatPercentage } from '@/lib/format'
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
import { Plus, PieChart, TrendingUp, TrendingDown } from 'lucide-react'
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field'
import { cn } from '@/lib/utils'
import {
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from 'recharts'

interface PortfolioAsset {
  id: string
  name: string
  category: string
  quantity: number
  buy_price: number
  current_price: number | null
  currency: string
}

const categories = [
  { value: 'crypto', label: 'Crypto' },
  { value: 'saham', label: 'Saham' },
  { value: 'reksadana', label: 'Reksa Dana' },
  { value: 'obligasi', label: 'Obligasi' },
  { value: 'dana_darurat', label: 'Dana Darurat' },
]

const COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
]

export default function PortfolioPage() {
  const router = useRouter()
  const { currentAccount } = useAccountStore()
  const isZai = hasZaiFeatures(currentAccount)

  const [assets, setAssets] = useState<PortfolioAsset[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [creating, setCreating] = useState(false)

  // Form state
  const [assetName, setAssetName] = useState('')
  const [assetCategory, setAssetCategory] = useState('')
  const [assetQuantity, setAssetQuantity] = useState('')
  const [assetBuyPrice, setAssetBuyPrice] = useState('')
  const [assetCurrentPrice, setAssetCurrentPrice] = useState('')

  useEffect(() => {
    if (!isZai) {
      router.push('/')
      return
    }

    const fetchAssets = async () => {
      setLoading(true)
      const supabase = createClient()
      const { data } = await supabase
        .from('portfolio_assets')
        .select('*')
        .eq('account_id', currentAccount.id)
        .order('category', { ascending: true })

      if (data) setAssets(data)
      setLoading(false)
    }

    fetchAssets()
  }, [currentAccount.id, isZai, router])

  const handleCreateAsset = async () => {
    if (!assetName || !assetCategory || !assetQuantity || !assetBuyPrice) return

    setCreating(true)
    const supabase = createClient()
    const { error } = await supabase.from('portfolio_assets').insert({
      account_id: currentAccount.id,
      name: assetName,
      category: assetCategory,
      quantity: parseFloat(assetQuantity),
      buy_price: parseFloat(assetBuyPrice),
      current_price: assetCurrentPrice ? parseFloat(assetCurrentPrice) : null,
      currency: 'IDR',
    })

    if (!error) {
      setAssetName('')
      setAssetCategory('')
      setAssetQuantity('')
      setAssetBuyPrice('')
      setAssetCurrentPrice('')
      setDialogOpen(false)
      const { data } = await supabase
        .from('portfolio_assets')
        .select('*')
        .eq('account_id', currentAccount.id)
        .order('category', { ascending: true })
      if (data) setAssets(data)
    }
    setCreating(false)
  }

  if (!isZai) {
    return null
  }

  // Calculate totals
  const totalInvested = assets.reduce(
    (sum, a) => sum + Number(a.quantity) * Number(a.buy_price),
    0
  )
  const currentValue = assets.reduce(
    (sum, a) => sum + Number(a.quantity) * Number(a.current_price || a.buy_price),
    0
  )
  const profitLoss = currentValue - totalInvested
  const profitLossPercent = totalInvested > 0 ? (profitLoss / totalInvested) * 100 : 0

  // Category distribution for pie chart
  const categoryDistribution = categories
    .map((cat) => {
      const catAssets = assets.filter((a) => a.category === cat.value)
      const value = catAssets.reduce(
        (sum, a) => sum + Number(a.quantity) * Number(a.current_price || a.buy_price),
        0
      )
      return { name: cat.label, value }
    })
    .filter((c) => c.value > 0)

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Portfolio</h1>
          <p className="text-sm text-muted-foreground md:text-base">
            Manage your investment portfolio
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="w-full sm:w-auto">
              <Plus className="mr-2 h-4 w-4" />
              Add Asset
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Add Portfolio Asset</DialogTitle>
              <DialogDescription>Track a new investment asset</DialogDescription>
            </DialogHeader>
            <FieldGroup className="py-4">
              <Field>
                <FieldLabel>Asset Name</FieldLabel>
                <Input
                  placeholder="e.g., Bitcoin, BBCA, Bibit Pasar Uang"
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>Category</FieldLabel>
                <Select value={assetCategory} onValueChange={setAssetCategory}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel>Quantity</FieldLabel>
                <Input
                  type="number"
                  placeholder="e.g., 100"
                  value={assetQuantity}
                  onChange={(e) => setAssetQuantity(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>Buy Price (per unit, IDR)</FieldLabel>
                <Input
                  type="number"
                  placeholder="e.g., 10000"
                  value={assetBuyPrice}
                  onChange={(e) => setAssetBuyPrice(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>Current Price (per unit, IDR - optional)</FieldLabel>
                <Input
                  type="number"
                  placeholder="Leave empty to use buy price"
                  value={assetCurrentPrice}
                  onChange={(e) => setAssetCurrentPrice(e.target.value)}
                />
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleCreateAsset}
                disabled={creating || !assetName || !assetCategory || !assetQuantity || !assetBuyPrice}
              >
                {creating ? 'Adding...' : 'Add Asset'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-3 sm:grid-cols-3 md:gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Invested</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold md:text-2xl">{formatCurrency(totalInvested)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Current Value</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold md:text-2xl">{formatCurrency(currentValue)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Returns</CardTitle>
            {profitLoss >= 0 ? (
              <TrendingUp className="h-4 w-4 text-green-500" />
            ) : (
              <TrendingDown className="h-4 w-4 text-red-500" />
            )}
          </CardHeader>
          <CardContent>
            <div
              className={cn(
                'text-xl font-bold md:text-2xl',
                profitLoss >= 0 ? 'text-green-600' : 'text-red-600'
              )}
            >
              {profitLoss >= 0 ? '+' : ''}
              {formatCurrency(profitLoss)}
            </div>
            <p className="text-xs text-muted-foreground">{formatPercentage(profitLossPercent)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts and Assets */}
      <div className="grid gap-4 lg:grid-cols-5 md:gap-6">
        {/* Category Distribution */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Asset Allocation</CardTitle>
            <CardDescription>Distribution by category</CardDescription>
          </CardHeader>
          <CardContent>
            {categoryDistribution.length > 0 ? (
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <Pie
                      data={categoryDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {categoryDistribution.map((_, index) => (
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
                    <Legend />
                  </RechartsPieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-[250px] items-center justify-center text-muted-foreground">
                No assets yet
              </div>
            )}
          </CardContent>
        </Card>

        {/* Asset List */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Your Assets</CardTitle>
            <CardDescription>All portfolio holdings</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex animate-pulse items-center justify-between py-3">
                    <div className="h-4 w-24 rounded bg-muted" />
                    <div className="h-4 w-20 rounded bg-muted" />
                  </div>
                ))}
              </div>
            ) : assets.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <PieChart className="mb-4 h-12 w-12 text-muted-foreground" />
                <h3 className="mb-2 text-lg font-semibold">No assets yet</h3>
                <p className="mb-4 text-sm text-muted-foreground">
                  Start building your portfolio
                </p>
              </div>
            ) : (
              <div className="divide-y">
                {assets.map((asset) => {
                  const invested = Number(asset.quantity) * Number(asset.buy_price)
                  const current =
                    Number(asset.quantity) * Number(asset.current_price || asset.buy_price)
                  const pl = current - invested
                  const plPercent = invested > 0 ? (pl / invested) * 100 : 0
                  const catLabel =
                    categories.find((c) => c.value === asset.category)?.label || asset.category

                  return (
                    <div
                      key={asset.id}
                      className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="font-medium">{asset.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {catLabel} • {Number(asset.quantity).toLocaleString()} units
                        </div>
                      </div>
                      <div className="text-left sm:text-right">
                        <div className="font-semibold">{formatCurrency(current)}</div>
                        <div
                          className={cn(
                            'text-xs',
                            pl >= 0 ? 'text-green-600' : 'text-red-600'
                          )}
                        >
                          {pl >= 0 ? '+' : ''}
                          {formatCurrency(pl)} ({formatPercentage(plPercent)})
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
