/**
 * db-init.ts
 *
 * Handles first-launch database initialization on a new machine.
 * Called once from instrumentation.ts on server start.
 *
 * Flow:
 *   1. Check if local data.db already exists and has data
 *   2. If YES → skip (already initialized)
 *   3. If NO  → push SQLite schema, then:
 *      a. If internet available → seed all data from Hostinger
 *      b. If offline           → create empty DB with default admin user
 */

import * as fs from 'fs'
import * as path from 'path'
import * as net from 'net'
import { execSync } from 'child_process'
import * as bcrypt from 'bcryptjs'

const DATA_DIR = 'C:/ProgramData/OmnicentricDMS'
const DB_PATH = `${DATA_DIR}/data.db`
const INIT_FLAG = `${DATA_DIR}/.initialized`
const SCHEMA_PATH = path.join(process.cwd(), 'prisma/schema.sqlite.prisma')

function isOnline(): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket()
    socket.setTimeout(3000)
    socket.connect(53, '8.8.8.8', () => { socket.destroy(); resolve(true) })
    socket.on('error', () => resolve(false))
    socket.on('timeout', () => resolve(false))
  })
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
    console.log('[DB Init] Created data directory:', DATA_DIR)
  }
}

function pushSchema() {
  console.log('[DB Init] Pushing SQLite schema...')
  execSync(`npx prisma db push --schema="${SCHEMA_PATH}" --skip-generate`, {
    cwd: process.cwd(),
    env: { ...process.env, LOCAL_DATABASE_URL: `file:${DB_PATH}` },
    stdio: 'pipe',
  })
  console.log('[DB Init] Schema pushed successfully.')
}

async function seedFromHostinger() {
  console.log('[DB Init] Internet detected — seeding from Hostinger MySQL...')

  // Dynamically import both clients
  const { PrismaClient: PrismaCloud } = await import('@prisma/client')
  const { PrismaClient: PrismaLocal } = await import('../generated/prisma-sqlite')

  const cloudUrl = process.env.CLOUD_DATABASE_URL || process.env.DATABASE_URL || ''
  const cloud = new PrismaCloud({ datasources: { db: { url: cloudUrl } }, log: [] })
  const local = new PrismaLocal({ datasources: { db: { url: `file:${DB_PATH}` } }, log: [] })

  function strip(row: any, ...fields: string[]) {
    const out = { ...row }
    for (const f of fields) delete out[f]
    return out
  }

  try {
    // Users
    const users = await cloud.user.findMany()
    for (const row of users) {
      await local.user.upsert({ where: { id: row.id }, create: row, update: row })
    }

    // Companies
    const companies = await cloud.company.findMany()
    for (const row of companies) {
      const data = strip(row, 'orderBookers', 'bankAccounts', 'inUseCashLedger', 'budgetTransactions', 'bulkSettlements', 'dailySheets', 'individualExpenses', 'roiSummaries', 'supplierLedgers', 'products')
      await local.company.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // OrderBookers
    const bookers = await cloud.orderBooker.findMany()
    for (const row of bookers) {
      const data = strip(row, 'attendance', 'salaryAdvances', 'monthlySalaries', 'dailySheets', 'bankTransactions', 'salesLedgers', 'productSales', 'companyBookerSalaries', 'company')
      await local.orderBooker.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Bank Accounts
    const bankAccounts = await cloud.bankAccount.findMany()
    for (const row of bankAccounts) {
      const data = strip(row, 'transactions', 'company')
      await local.bankAccount.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Daily Sheets
    const dailySheets = await cloud.dailySheet.findMany()
    for (const row of dailySheets) {
      const data = strip(row, 'transactions', 'cashBreakdown', 'orderBooker', 'company')
      await local.dailySheet.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Cash Breakdowns
    const cashBreakdowns = await cloud.cashBreakdown.findMany()
    for (const row of cashBreakdowns) {
      const data = strip(row, 'dailySheet')
      await local.cashBreakdown.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Bank Transactions
    const bankTxns = await cloud.bankTransaction.findMany()
    for (const row of bankTxns) {
      const data = strip(row, 'bankAccount', 'orderBooker', 'dailySheet')
      await local.bankTransaction.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Attendance
    const attendance = await cloud.attendanceRecord.findMany()
    for (const row of attendance) {
      const data = strip(row, 'orderBooker')
      await local.attendanceRecord.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Salary Advances
    const advances = await cloud.salaryAdvance.findMany()
    for (const row of advances) {
      const data = strip(row, 'orderBooker')
      await local.salaryAdvance.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Monthly Salaries
    const monthlySalaries = await cloud.monthlySalary.findMany()
    for (const row of monthlySalaries) {
      const data = strip(row, 'orderBooker')
      await local.monthlySalary.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // InUse Cash Ledger
    const cashLedgers = await cloud.inUseCashLedger.findMany()
    for (const row of cashLedgers) {
      const data = strip(row, 'company')
      await local.inUseCashLedger.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Budget Transactions
    const budgetTxns = await cloud.budgetCashTransaction.findMany()
    for (const row of budgetTxns) {
      const data = strip(row, 'company')
      await local.budgetCashTransaction.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Bulk Settlements
    const bulkSettlements = await cloud.bulkSettlementRecord.findMany()
    for (const row of bulkSettlements) {
      const data = strip(row, 'company')
      await local.bulkSettlementRecord.upsert({
        where: { companyId_date: { companyId: data.companyId, date: data.date } },
        create: data, update: data,
      })
    }

    // Supplier Ledgers
    const supplierLedgers = await cloud.supplierLedger.findMany()
    for (const row of supplierLedgers) {
      const data = strip(row, 'company')
      await local.supplierLedger.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Booker Sales Ledgers
    const salesLedgers = await cloud.bookerSalesLedger.findMany()
    for (const row of salesLedgers) {
      const data = strip(row, 'orderBooker')
      await local.bookerSalesLedger.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Products
    const products = await cloud.product.findMany()
    for (const row of products) {
      const data = strip(row, 'company', 'sales', 'stockTransactions', 'claimTransactions')
      await local.product.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Product Sales
    const productSales = await cloud.productSale.findMany()
    for (const row of productSales) {
      const data = strip(row, 'orderBooker', 'product')
      await local.productSale.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Stock & Claim Transactions
    const stockTxns = await cloud.stockTransaction.findMany()
    for (const row of stockTxns) {
      const data = strip(row, 'product')
      await local.stockTransaction.upsert({ where: { id: data.id }, create: data, update: data })
    }
    const claimTxns = await cloud.claimTransaction.findMany()
    for (const row of claimTxns) {
      const data = strip(row, 'product')
      await local.claimTransaction.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Reserve EB
    const reserves = await cloud.reserveEb.findMany()
    for (const row of reserves) {
      const data = strip(row, 'transactions')
      await local.reserveEb.upsert({ where: { id: data.id }, create: data, update: data })
    }
    const reserveTxns = await cloud.reserveEbTransaction.findMany()
    for (const row of reserveTxns) {
      const data = strip(row, 'reserve')
      await local.reserveEbTransaction.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Vehicles
    const vehicles = await cloud.vehicle.findMany()
    for (const row of vehicles) {
      const data = strip(row, 'monthlyExpenses')
      await local.vehicle.upsert({ where: { id: data.id }, create: data, update: data })
    }
    const vehicleExpenses = await cloud.vehicleMonthlyExpense.findMany()
    for (const row of vehicleExpenses) {
      const data = strip(row, 'vehicle')
      await local.vehicleMonthlyExpense.upsert({
        where: { vehicleId_month: { vehicleId: data.vehicleId, month: data.month } },
        create: data, update: data,
      })
    }

    // Distribution Expenses
    const distExpenses = await cloud.distributionExpense.findMany()
    for (const row of distExpenses) {
      await local.distributionExpense.upsert({ where: { id: row.id }, create: row, update: row })
    }
    const distDefaults = await cloud.distributionExpenseDefault.findMany()
    for (const row of distDefaults) {
      await local.distributionExpenseDefault.upsert({ where: { id: row.id }, create: row, update: row })
    }

    // Company Individual Expenses
    const indExpenses = await cloud.companyIndividualExpense.findMany()
    for (const row of indExpenses) {
      const data = strip(row, 'company')
      await local.companyIndividualExpense.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // Company Booker Salaries
    const bookerSalaries = await cloud.companyBookerSalary.findMany()
    for (const row of bookerSalaries) {
      const data = strip(row, 'orderBooker')
      await local.companyBookerSalary.upsert({ where: { id: data.id }, create: data, update: data })
    }

    // ROI Summaries & Support Items
    const roiSummaries = await cloud.companyRoiSummary.findMany()
    for (const row of roiSummaries) {
      const data = strip(row, 'company', 'supportItems')
      await local.companyRoiSummary.upsert({
        where: { companyId_month: { companyId: data.companyId, month: data.month } },
        create: data, update: data,
      })
    }
    const supportItems = await cloud.companySupportItem.findMany()
    for (const row of supportItems) {
      const data = strip(row, 'roiSummary')
      await local.companySupportItem.upsert({ where: { id: data.id }, create: data, update: data })
    }

    console.log('[DB Init] Seeding from Hostinger complete.')
  } finally {
    await cloud.$disconnect()
    await local.$disconnect()
  }
}

async function createMinimalOfflineDatabase() {
  console.log('[DB Init] Offline mode — creating minimal local database...')

  const { PrismaClient: PrismaLocal } = await import('../generated/prisma-sqlite')
  const local = new PrismaLocal({ datasources: { db: { url: `file:${DB_PATH}` } }, log: [] })

  try {
    // Check if admin already exists
    const existing = await local.user.findFirst({ where: { email: 'admin@omnicentric.com' } })
    if (!existing) {
      const passwordHash = await bcrypt.hash('admin123', 12)
      await local.user.create({
        data: {
          email: 'admin@omnicentric.com',
          name: 'Super Admin',
          passwordHash,
          role: 'SUPER_ADMIN',
          active: true,
        },
      })
      console.log('[DB Init] Default admin user created (email: admin@omnicentric.com, password: admin123)')
    }
  } finally {
    await local.$disconnect()
  }
}

export async function initializeLocalDatabase() {
  try {
    ensureDataDir()

    // If already initialized, skip
    if (fs.existsSync(INIT_FLAG)) {
      console.log('[DB Init] Already initialized — skipping.')
      return
    }

    // Push schema to create tables
    pushSchema()

    // Check internet and seed accordingly
    const online = await isOnline()
    if (online) {
      try {
        await seedFromHostinger()
      } catch (err) {
        console.error('[DB Init] Hostinger seed failed, falling back to offline init:', err)
        await createMinimalOfflineDatabase()
      }
    } else {
      await createMinimalOfflineDatabase()
    }

    // Write init flag so we don't re-seed on next start
    fs.writeFileSync(INIT_FLAG, new Date().toISOString())
    console.log('[DB Init] Initialization complete!')
  } catch (err) {
    console.error('[DB Init] CRITICAL: Database initialization failed:', err)
    // Don't throw — let the app start anyway; it will show errors as needed
  }
}
