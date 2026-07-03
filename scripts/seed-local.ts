/**
 * seed-local.ts
 *
 * One-time script: seeds local SQLite from Hostinger MySQL.
 * Run with: npx tsx scripts/seed-local.ts
 */
import { PrismaClient as PrismaCloudClient } from '@prisma/client'
import { PrismaClient as PrismaLocalClient } from '../src/generated/prisma-sqlite'
import * as fs from 'fs'

const DATA_DIR = 'C:/ProgramData/OmnicentricDMS'
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })

const CLOUD_URL = process.env.CLOUD_DATABASE_URL || process.env.DATABASE_URL || ''

const cloud = new PrismaCloudClient({
  datasources: { db: { url: CLOUD_URL } },
  log: ['error'],
})
const local = new PrismaLocalClient({
  datasources: { db: { url: `file:${DATA_DIR}/data.db` } },
  log: ['error'],
})

function strip(row: any, ...fields: string[]) {
  const out = { ...row }
  for (const f of fields) delete out[f]
  return out
}

async function seed() {
  console.log('Seeding local SQLite from Hostinger MySQL...\n')

  // Users
  const users = await cloud.user.findMany()
  for (const row of users) {
    await local.user.upsert({ where: { id: row.id }, create: row, update: row })
  }
  console.log(`Users: ${users.length}`)

  // Companies
  const companies = await cloud.company.findMany()
  for (const row of companies) {
    const data = strip(row, 'orderBookers', 'bankAccounts', 'inUseCashLedger', 'budgetTransactions', 'bulkSettlements', 'dailySheets', 'individualExpenses', 'roiSummaries', 'supplierLedgers', 'products')
    await local.company.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`Companies: ${companies.length}`)

  // OrderBookers
  const bookers = await cloud.orderBooker.findMany()
  for (const row of bookers) {
    const data = strip(row, 'attendance', 'salaryAdvances', 'monthlySalaries', 'dailySheets', 'bankTransactions', 'salesLedgers', 'productSales', 'companyBookerSalaries', 'company')
    await local.orderBooker.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`OrderBookers: ${bookers.length}`)

  // Bank Accounts
  const bankAccounts = await cloud.bankAccount.findMany()
  for (const row of bankAccounts) {
    const data = strip(row, 'transactions', 'company')
    await local.bankAccount.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`BankAccounts: ${bankAccounts.length}`)

  // Daily Sheets
  const dailySheets = await cloud.dailySheet.findMany()
  for (const row of dailySheets) {
    const data = strip(row, 'transactions', 'cashBreakdown', 'orderBooker', 'company')
    await local.dailySheet.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`DailySheets: ${dailySheets.length}`)

  // Cash Breakdowns
  const cashBreakdowns = await cloud.cashBreakdown.findMany()
  for (const row of cashBreakdowns) {
    const data = strip(row, 'dailySheet')
    await local.cashBreakdown.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`CashBreakdowns: ${cashBreakdowns.length}`)

  // Bank Transactions
  const bankTxns = await cloud.bankTransaction.findMany()
  for (const row of bankTxns) {
    const data = strip(row, 'bankAccount', 'orderBooker', 'dailySheet')
    await local.bankTransaction.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`BankTransactions: ${bankTxns.length}`)

  // Attendance
  const attendance = await cloud.attendanceRecord.findMany()
  for (const row of attendance) {
    const data = strip(row, 'orderBooker')
    await local.attendanceRecord.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`Attendance: ${attendance.length}`)

  // Salary Advances
  const advances = await cloud.salaryAdvance.findMany()
  for (const row of advances) {
    const data = strip(row, 'orderBooker')
    await local.salaryAdvance.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`SalaryAdvances: ${advances.length}`)

  // Monthly Salaries
  const monthlySalaries = await cloud.monthlySalary.findMany()
  for (const row of monthlySalaries) {
    const data = strip(row, 'orderBooker')
    await local.monthlySalary.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`MonthlySalaries: ${monthlySalaries.length}`)

  // InUse Cash Ledger
  const cashLedgers = await cloud.inUseCashLedger.findMany()
  for (const row of cashLedgers) {
    const data = strip(row, 'company')
    await local.inUseCashLedger.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`InUseCashLedgers: ${cashLedgers.length}`)

  // Budget Transactions
  const budgetTxns = await cloud.budgetCashTransaction.findMany()
  for (const row of budgetTxns) {
    const data = strip(row, 'company')
    await local.budgetCashTransaction.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`BudgetTransactions: ${budgetTxns.length}`)

  // Bulk Settlements
  const bulkSettlements = await cloud.bulkSettlementRecord.findMany()
  for (const row of bulkSettlements) {
    const data = strip(row, 'company')
    await local.bulkSettlementRecord.upsert({
      where: { companyId_date: { companyId: data.companyId, date: data.date } },
      create: data,
      update: data,
    })
  }
  console.log(`BulkSettlements: ${bulkSettlements.length}`)

  // Supplier Ledgers
  const supplierLedgers = await cloud.supplierLedger.findMany()
  for (const row of supplierLedgers) {
    const data = strip(row, 'company')
    await local.supplierLedger.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`SupplierLedgers: ${supplierLedgers.length}`)

  // Booker Sales Ledgers
  const salesLedgers = await cloud.bookerSalesLedger.findMany()
  for (const row of salesLedgers) {
    const data = strip(row, 'orderBooker')
    await local.bookerSalesLedger.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`SalesLedgers: ${salesLedgers.length}`)

  // Products
  const products = await cloud.product.findMany()
  for (const row of products) {
    const data = strip(row, 'company', 'sales', 'stockTransactions', 'claimTransactions')
    await local.product.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`Products: ${products.length}`)

  // Product Sales
  const productSales = await cloud.productSale.findMany()
  for (const row of productSales) {
    const data = strip(row, 'orderBooker', 'product')
    await local.productSale.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`ProductSales: ${productSales.length}`)

  // Stock Transactions
  const stockTxns = await cloud.stockTransaction.findMany()
  for (const row of stockTxns) {
    const data = strip(row, 'product')
    await local.stockTransaction.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`StockTransactions: ${stockTxns.length}`)

  // Claim Transactions
  const claimTxns = await cloud.claimTransaction.findMany()
  for (const row of claimTxns) {
    const data = strip(row, 'product')
    await local.claimTransaction.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`ClaimTransactions: ${claimTxns.length}`)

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
  console.log(`ReserveEb: ${reserves.length}, Transactions: ${reserveTxns.length}`)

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
      create: data,
      update: data,
    })
  }
  console.log(`Vehicles: ${vehicles.length}, Monthly: ${vehicleExpenses.length}`)

  // Distribution Expenses
  const distExpenses = await cloud.distributionExpense.findMany()
  for (const row of distExpenses) {
    await local.distributionExpense.upsert({ where: { id: row.id }, create: row, update: row })
  }
  const distDefaults = await cloud.distributionExpenseDefault.findMany()
  for (const row of distDefaults) {
    await local.distributionExpenseDefault.upsert({ where: { id: row.id }, create: row, update: row })
  }
  console.log(`DistributionExpenses: ${distExpenses.length}, Defaults: ${distDefaults.length}`)

  // Company Individual Expenses
  const indExpenses = await cloud.companyIndividualExpense.findMany()
  for (const row of indExpenses) {
    const data = strip(row, 'company')
    await local.companyIndividualExpense.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`CompanyIndividualExpenses: ${indExpenses.length}`)

  // Company Booker Salaries
  const bookerSalaries = await cloud.companyBookerSalary.findMany()
  for (const row of bookerSalaries) {
    const data = strip(row, 'orderBooker')
    await local.companyBookerSalary.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`CompanyBookerSalaries: ${bookerSalaries.length}`)

  // ROI Summaries
  const roiSummaries = await cloud.companyRoiSummary.findMany()
  for (const row of roiSummaries) {
    const data = strip(row, 'company', 'supportItems')
    await local.companyRoiSummary.upsert({
      where: { companyId_month: { companyId: data.companyId, month: data.month } },
      create: data,
      update: data,
    })
  }
  const supportItems = await cloud.companySupportItem.findMany()
  for (const row of supportItems) {
    const data = strip(row, 'roiSummary')
    await local.companySupportItem.upsert({ where: { id: data.id }, create: data, update: data })
  }
  console.log(`ROI Summaries: ${roiSummaries.length}, Support Items: ${supportItems.length}`)

  console.log('\nLocal SQLite database fully seeded from Hostinger!')
  await cloud.$disconnect()
  await local.$disconnect()
}

seed().catch((e) => {
  console.error('Seed failed:', e)
  process.exit(1)
})
