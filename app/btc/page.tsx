'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAccountStore, hasZaiFeatures } from '@/lib/store/account-store'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency, formatBTC, formatDateTime } from '@/lib/format'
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
import { Bitcoin, Plus, TrendingUp, TrendingDown } from 'lucide-react'
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

interface BTCPurchase {
  id: string
  amount_idr: number
  btc_price_usd: number
  btc_amount: number
  purchase_date: string
}

// Sample BTC price history data
const priceHistory = [
  { date: 'Jan', price: 42000 },
  { date: 'Feb', price: 44500 },
  { date: 'Mar', price: 51000 },
  { date: 'Apr', price: 63000 },
  { date: 'May', price: 67500 },
  { date: 'Jun', price: 71000 },
]

// Exchange rate (sample)
const USD_TO_IDR = 15500

export default function BTCPage() {
  const router = useRouter()
  const { currentAccount } = useAccountStore()
  const isZai = hasZaiFeatures(currentAccount)

  const [purchases, setPurchases] = useState<BTCPurchase[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [amountIDR, setAmountIDR] = useState('')
  const [btcPrice, setBtcPrice] = useState('71000')

  useEffect(() => {
    if (!isZai) {
      router.push('/')
      return
    }

    const fetchPurchases = async () => {
      setLoading(true)
      const supabase = createClient()
      const { data } = await supabase
        .from('btc_purchases')
        .select('*')
        .eq('account_id', currentAccount.id)
        .order('purchase_date', { ascending: false })

      if (data) setPurchases(data)
      setLoading(false)
    }

    fetchPurchases()
  }, [currentAccount.id, isZai, router])

  const handleCreatePurchase = async () => {
    if (!amountIDR || !btcPrice) return

    setCreating(true)
    const supabase = createClient()

    const idrAmount = parseFloat(amountIDR)
    const priceUSD = parseFloat(btcPrice)
    const btcAmount = idrAmount / USD_TO_IDR / priceUSD

    const { error } = await supabase.from('btc_purchases').insert({
      account_id: currentAccount.id,
      amount_idr: idrAmount,
      btc_price_usd: priceUSD,
      btc_amount: btcAmount,
      purchase_date: new Date().toISOString(),
    })

    if (!error) {
      setAmountIDR('')
      setDialogOpen(false)
      const { data } = await supabase
        .from('btc_purchases')
        .select('*')
        .eq('account_id', currentAccount.id)
        .order('purchase_date', { ascending: false })
      if (data) setPurchases(data)
    }
    setCreating(false)
  }

  if (!isZai) {
    return null
  }

  const totalBTC = purchases.reduce((sum, p) => sum + Number(p.btc_amount), 0)
  const totalInvested = purchases.reduce((sum, p) => sum + Number(p.amount_idr), 0)
  const currentBTCPrice = 71000
  const currentValueIDR = totalBTC * currentBTCPrice * USD_TO_IDR
  const profitLoss = currentValueIDR - totalInvested
  const profitLossPercent = totalInvested > 0 ? (profitLoss / totalInvested) * 100 : 0

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Bitcoin</h1>
          <p className="text-sm text-muted-foreground md:text-base">
            Track your BTC purchases and performance
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="w-full sm:w-auto">
              <Plus className="mr-2 h-4 w-4" />
              Buy BTC
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Record BTC Purchase</DialogTitle>
              <DialogDescription>
                Track a new Bitcoin purchase
              </DialogDescription>
            </DialogHeader>
            <FieldGroup className="py-4">
              <Field>
                <FieldLabel>Amount (IDR)</FieldLabel>
                <Input
                  type="number"
                  placeholder="e.g., 1000000"
                  value={amountIDR}
                  onChange={(e) => setAmountIDR(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>BTC Price (USD)</FieldLabel>
                <Input
                  type="number"
                  placeholder="e.g., 71000"
                  value={btcPrice}
                  onChange={(e) => setBtcPrice(e.target.value)}
                />
              </Field>
              {amountIDR && btcPrice && (
                <div className="rounded-lg bg-muted p-3">
                  <div className="text-sm text-muted-foreground">You will receive approximately:</div>
                  <div className="text-lg font-bold">
                    {formatBTC(parseFloat(amountIDR) / USD_TO_IDR / parseFloat(btcPrice))} BTC
                  </div>
                </div>
              )}
            </FieldGroup>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreatePurchase} disabled={creating || !amountIDR}>
                {creating ? 'Recording...' : 'Record Purchase'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 md:gap-4">
        <Card className="border-chart-1/30 bg-chart-1/5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total BTC</CardTitle>
            <Bitcoin className="h-4 w-4 text-chart-1" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold md:text-2xl">{formatBTC(totalBTC)} BTC</div>
          </CardContent>
        </Card>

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
            <div className="text-xl font-bold md:text-2xl">{formatCurrency(currentValueIDR)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Profit/Loss</CardTitle>
            {profitLoss >= 0 ? (
              <TrendingUp className="h-4 w-4 text-green-500" />
            ) : (
              <TrendingDown className="h-4 w-4 text-red-500" />
            )}
          </CardHeader>
          <CardContent>
            <div
              className={`text-xl font-bold md:text-2xl ${
                profitLoss >= 0 ? 'text-green-600' : 'text-red-600'
              }`}
            >
              {profitLoss >= 0 ? '+' : ''}
              {formatCurrency(profitLoss)}
            </div>
            <p className="text-xs text-muted-foreground">
              {profitLossPercent >= 0 ? '+' : ''}
              {profitLossPercent.toFixed(2)}%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Price Chart */}
      <Card>
        <CardHeader>
          <CardTitle>BTC Price History</CardTitle>
          <CardDescription>USD price over the last 6 months</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[250px] md:h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={priceHistory} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="date" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                <YAxis
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                  tickFormatter={(v) => `$${(v / 1000).toFixed(0)}K`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                  }}
                  formatter={(value: number) => [`$${value.toLocaleString()}`, 'Price']}
                />
                <Line
                  type="monotone"
                  dataKey="price"
                  stroke="hsl(var(--chart-1))"
                  strokeWidth={2}
                  dot={{ fill: 'hsl(var(--chart-1))' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Purchase History */}
      <Card>
        <CardHeader>
          <CardTitle>Purchase History</CardTitle>
          <CardDescription>Your BTC purchase records</CardDescription>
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
          ) : purchases.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Bitcoin className="mb-4 h-12 w-12 text-muted-foreground" />
              <h3 className="mb-2 text-lg font-semibold">No purchases yet</h3>
              <p className="mb-4 text-sm text-muted-foreground">
                Start recording your BTC purchases
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {purchases.map((purchase) => (
                <div
                  key={purchase.id}
                  className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="font-medium">{formatBTC(Number(purchase.btc_amount))} BTC</div>
                    <div className="text-xs text-muted-foreground">
                      @ ${Number(purchase.btc_price_usd).toLocaleString()} USD
                    </div>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="font-semibold">
                      {formatCurrency(Number(purchase.amount_idr))}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatDateTime(purchase.purchase_date)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
