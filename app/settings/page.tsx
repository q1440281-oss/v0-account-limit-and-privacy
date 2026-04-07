'use client'

import { useState, useRef } from 'react'
import { useAccountStore, hasZaiFeatures } from '@/lib/store/account-store'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Download, Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react'
import * as XLSX from 'xlsx'

interface ExportData {
  wallets: {
    name: string
    type: string
    balance: number
    currency: string
  }[]
  transactions: {
    date: string
    type: string
    category: string
    amount: number
    description: string
    wallet: string
  }[]
  budgets: {
    category: string
    amount: number
    spent: number
    period: string
  }[]
  btc_purchases?: {
    date: string
    amount_usd: number
    btc_amount: number
    price_per_btc: number
  }[]
  portfolio_assets?: {
    name: string
    symbol: string
    category: string
    quantity: number
    buy_price: number
    current_price: number
    purchase_date: string
  }[]
}

type ImportStatus = 'idle' | 'loading' | 'success' | 'error'

export default function SettingsPage() {
  const { currentAccount } = useAccountStore()
  const isZai = hasZaiFeatures(currentAccount)
  const supabase = createClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const [exportStatus, setExportStatus] = useState<ImportStatus>('idle')
  const [importStatus, setImportStatus] = useState<ImportStatus>('idle')
  const [statusMessage, setStatusMessage] = useState('')

  const handleExport = async () => {
    setExportStatus('loading')
    setStatusMessage('Mengambil data...')

    try {
      // Fetch wallets
      const { data: wallets } = await supabase
        .from('wallets')
        .select('name, type, balance, currency')
        .eq('account_id', currentAccount.id)

      // Fetch transactions with wallet names
      const { data: transactions } = await supabase
        .from('transactions')
        .select(`
          date,
          type,
          category,
          amount,
          description,
          wallets!inner(name)
        `)
        .eq('wallets.account_id', currentAccount.id)

      // Fetch budgets
      const { data: budgets } = await supabase
        .from('budgets')
        .select('category, amount, spent, period')
        .eq('account_id', currentAccount.id)

      const exportData: ExportData = {
        wallets: wallets || [],
        transactions: (transactions || []).map((t: Record<string, unknown>) => ({
          date: t.date as string,
          type: t.type as string,
          category: t.category as string,
          amount: t.amount as number,
          description: t.description as string,
          wallet: (t.wallets as { name: string })?.name || '',
        })),
        budgets: budgets || [],
      }

      // For Zai, also export BTC and Portfolio
      if (isZai) {
        const { data: btcPurchases } = await supabase
          .from('btc_purchases')
          .select('date, amount_usd, btc_amount, price_per_btc')
          .eq('account_id', currentAccount.id)

        const { data: portfolioAssets } = await supabase
          .from('portfolio_assets')
          .select('name, symbol, category, quantity, buy_price, current_price, purchase_date')
          .eq('account_id', currentAccount.id)

        exportData.btc_purchases = btcPurchases || []
        exportData.portfolio_assets = portfolioAssets || []
      }

      // Create workbook with multiple sheets
      const wb = XLSX.utils.book_new()

      // Wallets sheet
      if (exportData.wallets.length > 0) {
        const walletsWs = XLSX.utils.json_to_sheet(exportData.wallets)
        XLSX.utils.book_append_sheet(wb, walletsWs, 'Wallets')
      }

      // Transactions sheet
      if (exportData.transactions.length > 0) {
        const transactionsWs = XLSX.utils.json_to_sheet(exportData.transactions)
        XLSX.utils.book_append_sheet(wb, transactionsWs, 'Transactions')
      }

      // Budgets sheet
      if (exportData.budgets.length > 0) {
        const budgetsWs = XLSX.utils.json_to_sheet(exportData.budgets)
        XLSX.utils.book_append_sheet(wb, budgetsWs, 'Budgets')
      }

      // BTC Purchases sheet (Zai only)
      if (isZai && exportData.btc_purchases && exportData.btc_purchases.length > 0) {
        const btcWs = XLSX.utils.json_to_sheet(exportData.btc_purchases)
        XLSX.utils.book_append_sheet(wb, btcWs, 'BTC_Purchases')
      }

      // Portfolio Assets sheet (Zai only)
      if (isZai && exportData.portfolio_assets && exportData.portfolio_assets.length > 0) {
        const portfolioWs = XLSX.utils.json_to_sheet(exportData.portfolio_assets)
        XLSX.utils.book_append_sheet(wb, portfolioWs, 'Portfolio_Assets')
      }

      // Generate filename with account name and date
      const date = new Date().toISOString().split('T')[0]
      const filename = `${currentAccount.name}_Financial_Data_${date}.xlsx`

      // Download the file
      XLSX.writeFile(wb, filename)

      setExportStatus('success')
      setStatusMessage('Data berhasil diekspor!')
      setTimeout(() => setExportStatus('idle'), 3000)
    } catch (error) {
      console.error('Export error:', error)
      setExportStatus('error')
      setStatusMessage('Gagal mengekspor data')
      setTimeout(() => setExportStatus('idle'), 3000)
    }
  }

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setImportStatus('loading')
    setStatusMessage('Memproses file...')

    try {
      const data = await file.arrayBuffer()
      const wb = XLSX.read(data)

      // Process Wallets sheet
      if (wb.SheetNames.includes('Wallets')) {
        const walletsSheet = wb.Sheets['Wallets']
        const wallets = XLSX.utils.sheet_to_json(walletsSheet) as ExportData['wallets']
        
        for (const wallet of wallets) {
          // Check if wallet exists
          const { data: existing } = await supabase
            .from('wallets')
            .select('id')
            .eq('account_id', currentAccount.id)
            .eq('name', wallet.name)
            .single()

          if (existing) {
            // Update existing wallet
            await supabase
              .from('wallets')
              .update({
                type: wallet.type,
                balance: wallet.balance,
                currency: wallet.currency,
              })
              .eq('id', existing.id)
          } else {
            // Insert new wallet
            await supabase
              .from('wallets')
              .insert({
                account_id: currentAccount.id,
                name: wallet.name,
                type: wallet.type,
                balance: wallet.balance,
                currency: wallet.currency,
              })
          }
        }
      }

      // Process Transactions sheet
      if (wb.SheetNames.includes('Transactions')) {
        const transactionsSheet = wb.Sheets['Transactions']
        const transactions = XLSX.utils.sheet_to_json(transactionsSheet) as ExportData['transactions']
        
        for (const tx of transactions) {
          // Find wallet ID by name
          const { data: wallet } = await supabase
            .from('wallets')
            .select('id')
            .eq('account_id', currentAccount.id)
            .eq('name', tx.wallet)
            .single()

          if (wallet) {
            await supabase
              .from('transactions')
              .insert({
                wallet_id: wallet.id,
                date: tx.date,
                type: tx.type,
                category: tx.category,
                amount: tx.amount,
                description: tx.description,
              })
          }
        }
      }

      // Process Budgets sheet
      if (wb.SheetNames.includes('Budgets')) {
        const budgetsSheet = wb.Sheets['Budgets']
        const budgets = XLSX.utils.sheet_to_json(budgetsSheet) as ExportData['budgets']
        
        for (const budget of budgets) {
          // Check if budget exists for this category
          const { data: existing } = await supabase
            .from('budgets')
            .select('id')
            .eq('account_id', currentAccount.id)
            .eq('category', budget.category)
            .single()

          if (existing) {
            await supabase
              .from('budgets')
              .update({
                amount: budget.amount,
                spent: budget.spent,
                period: budget.period,
              })
              .eq('id', existing.id)
          } else {
            await supabase
              .from('budgets')
              .insert({
                account_id: currentAccount.id,
                category: budget.category,
                amount: budget.amount,
                spent: budget.spent,
                period: budget.period,
              })
          }
        }
      }

      // Process BTC Purchases sheet (Zai only)
      if (isZai && wb.SheetNames.includes('BTC_Purchases')) {
        const btcSheet = wb.Sheets['BTC_Purchases']
        const btcPurchases = XLSX.utils.sheet_to_json(btcSheet) as NonNullable<ExportData['btc_purchases']>
        
        for (const purchase of btcPurchases) {
          await supabase
            .from('btc_purchases')
            .insert({
              account_id: currentAccount.id,
              date: purchase.date,
              amount_usd: purchase.amount_usd,
              btc_amount: purchase.btc_amount,
              price_per_btc: purchase.price_per_btc,
            })
        }
      }

      // Process Portfolio Assets sheet (Zai only)
      if (isZai && wb.SheetNames.includes('Portfolio_Assets')) {
        const portfolioSheet = wb.Sheets['Portfolio_Assets']
        const portfolioAssets = XLSX.utils.sheet_to_json(portfolioSheet) as NonNullable<ExportData['portfolio_assets']>
        
        for (const asset of portfolioAssets) {
          // Check if asset exists
          const { data: existing } = await supabase
            .from('portfolio_assets')
            .select('id')
            .eq('account_id', currentAccount.id)
            .eq('symbol', asset.symbol)
            .single()

          if (existing) {
            await supabase
              .from('portfolio_assets')
              .update({
                name: asset.name,
                category: asset.category,
                quantity: asset.quantity,
                buy_price: asset.buy_price,
                current_price: asset.current_price,
                purchase_date: asset.purchase_date,
              })
              .eq('id', existing.id)
          } else {
            await supabase
              .from('portfolio_assets')
              .insert({
                account_id: currentAccount.id,
                name: asset.name,
                symbol: asset.symbol,
                category: asset.category,
                quantity: asset.quantity,
                buy_price: asset.buy_price,
                current_price: asset.current_price,
                purchase_date: asset.purchase_date,
              })
          }
        }
      }

      setImportStatus('success')
      setStatusMessage('Data berhasil diimpor!')
      setTimeout(() => setImportStatus('idle'), 3000)
    } catch (error) {
      console.error('Import error:', error)
      setImportStatus('error')
      setStatusMessage('Gagal mengimpor data. Pastikan format file benar.')
      setTimeout(() => setImportStatus('idle'), 3000)
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground md:text-3xl">Pengaturan</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Kelola ekspor dan impor data keuangan Anda
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Export Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="h-5 w-5 text-primary" />
              Export Data
            </CardTitle>
            <CardDescription>
              Ekspor semua data keuangan ke file XLSX yang kompatibel dengan Google Spreadsheet
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/50 p-4">
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="mt-0.5 h-5 w-5 text-primary" />
                <div className="text-sm">
                  <p className="font-medium text-foreground">Data yang akan diekspor:</p>
                  <ul className="mt-2 list-inside list-disc space-y-1 text-muted-foreground">
                    <li>Daftar Wallet</li>
                    <li>Riwayat Transaksi</li>
                    <li>Data Budget</li>
                    {isZai && (
                      <>
                        <li>Pembelian BTC</li>
                        <li>Portfolio Aset</li>
                      </>
                    )}
                  </ul>
                </div>
              </div>
            </div>

            <Button 
              onClick={handleExport} 
              disabled={exportStatus === 'loading'}
              className="w-full"
            >
              {exportStatus === 'loading' ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Mengekspor...
                </>
              ) : exportStatus === 'success' ? (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Berhasil!
                </>
              ) : exportStatus === 'error' ? (
                <>
                  <AlertCircle className="mr-2 h-4 w-4" />
                  Gagal
                </>
              ) : (
                <>
                  <Download className="mr-2 h-4 w-4" />
                  Export ke XLSX
                </>
              )}
            </Button>

            {exportStatus !== 'idle' && (
              <p className={`text-center text-sm ${
                exportStatus === 'success' ? 'text-primary' : 
                exportStatus === 'error' ? 'text-destructive' : 
                'text-muted-foreground'
              }`}>
                {statusMessage}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Import Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-primary" />
              Import Data
            </CardTitle>
            <CardDescription>
              Impor data keuangan dari file XLSX
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/50 p-4">
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="mt-0.5 h-5 w-5 text-primary" />
                <div className="text-sm">
                  <p className="font-medium text-foreground">Catatan penting:</p>
                  <ul className="mt-2 list-inside list-disc space-y-1 text-muted-foreground">
                    <li>Gunakan file hasil ekspor sebagai template</li>
                    <li>Data yang sama akan diperbarui</li>
                    <li>Data baru akan ditambahkan</li>
                    <li>Pastikan format kolom sesuai</li>
                  </ul>
                </div>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImport}
              className="hidden"
            />

            <Button 
              onClick={handleImportClick} 
              variant="outline"
              disabled={importStatus === 'loading'}
              className="w-full"
            >
              {importStatus === 'loading' ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Mengimpor...
                </>
              ) : importStatus === 'success' ? (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Berhasil!
                </>
              ) : importStatus === 'error' ? (
                <>
                  <AlertCircle className="mr-2 h-4 w-4" />
                  Gagal
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Pilih File XLSX
                </>
              )}
            </Button>

            {importStatus !== 'idle' && (
              <p className={`text-center text-sm ${
                importStatus === 'success' ? 'text-primary' : 
                importStatus === 'error' ? 'text-destructive' : 
                'text-muted-foreground'
              }`}>
                {statusMessage}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Info Section */}
      <Card>
        <CardHeader>
          <CardTitle>Informasi Format File</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 text-sm md:grid-cols-2">
            <div>
              <h4 className="font-medium text-foreground">Sheet: Wallets</h4>
              <p className="text-muted-foreground">name, type, balance, currency</p>
            </div>
            <div>
              <h4 className="font-medium text-foreground">Sheet: Transactions</h4>
              <p className="text-muted-foreground">date, type, category, amount, description, wallet</p>
            </div>
            <div>
              <h4 className="font-medium text-foreground">Sheet: Budgets</h4>
              <p className="text-muted-foreground">category, amount, spent, period</p>
            </div>
            {isZai && (
              <>
                <div>
                  <h4 className="font-medium text-foreground">Sheet: BTC_Purchases</h4>
                  <p className="text-muted-foreground">date, amount_usd, btc_amount, price_per_btc</p>
                </div>
                <div>
                  <h4 className="font-medium text-foreground">Sheet: Portfolio_Assets</h4>
                  <p className="text-muted-foreground">name, symbol, category, quantity, buy_price, current_price, purchase_date</p>
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
