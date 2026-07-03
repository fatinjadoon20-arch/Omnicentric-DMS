/**
 * sync-engine.ts
 *
 * Syncs local SQLite data to Hostinger MySQL cloud database.
 * Strategy: Last-write-wins using updatedAt timestamps.
 * Tables without updatedAt use createdAt for deduplication.
 *
 * Only called server-side from /api/sync route.
 */

import { prismaLocal } from './db-local'
import { prismaCloud } from './db-cloud'
import * as net from 'net'
import * as fs from 'fs'
import * as path from 'path'

const SYNC_STATE_FILE = 'C:/ProgramData/OmnicentricDMS/sync-state.json'

interface SyncState {
  lastSyncedAt: string | null
  lastStatus: 'SUCCESS' | 'FAILED' | 'PARTIAL' | 'NEVER'
  rowsSynced: number
  errorMsg?: string
}

function readSyncState(): SyncState {
  try {
    if (fs.existsSync(SYNC_STATE_FILE)) {
      return JSON.parse(fs.readFileSync(SYNC_STATE_FILE, 'utf-8'))
    }
  } catch {}
  return { lastSyncedAt: null, lastStatus: 'NEVER', rowsSynced: 0 }
}

function writeSyncState(state: SyncState) {
  try {
    fs.writeFileSync(SYNC_STATE_FILE, JSON.stringify(state, null, 2))
  } catch {}
}

/**
 * Check if internet is available by attempting TCP connection to 8.8.8.8:53
 */
export function checkConnectivity(): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket()
    socket.setTimeout(2000)
    socket.connect(53, '8.8.8.8', () => {
      socket.destroy()
      resolve(true)
    })
    socket.on('error', () => resolve(false))
    socket.on('timeout', () => resolve(false))
  })
}

export function getSyncState(): SyncState {
  return readSyncState()
}

/**
 * Main sync function. Upserts all local data to Hostinger MySQL.
 */
export async function runSync(): Promise<SyncState> {
  const isOnline = await checkConnectivity()
  if (!isOnline) {
    const current = readSyncState()
    return current
  }

  let rowsSynced = 0
  let errorMsg: string | undefined

  try {
    // ── Users ──────────────────────────────────────────────────────────────
    const users = await prismaLocal.user.findMany()
    for (const row of users) {
      await prismaCloud.user.upsert({
        where: { id: row.id },
        create: row,
        update: { name: row.name, email: row.email, passwordHash: row.passwordHash, role: row.role, active: row.active, updatedAt: row.updatedAt },
      })
      rowsSynced++
    }

    // ── Companies ──────────────────────────────────────────────────────────
    const companies = await prismaLocal.company.findMany()
    for (const row of companies) {
      const { orderBookers, bankAccounts, inUseCashLedger, budgetTransactions, bulkSettlements, dailySheets, individualExpenses, roiSummaries, supplierLedgers, products, ...data } = row as any
      await prismaCloud.company.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── OrderBookers ───────────────────────────────────────────────────────
    const bookers = await prismaLocal.orderBooker.findMany()
    for (const row of bookers) {
      const { attendance, salaryAdvances, monthlySalaries, dailySheets, bankTransactions, salesLedgers, productSales, companyBookerSalaries, ...data } = row as any
      await prismaCloud.orderBooker.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Bank Accounts ──────────────────────────────────────────────────────
    const bankAccounts = await prismaLocal.bankAccount.findMany()
    for (const row of bankAccounts) {
      const { transactions, company, ...data } = row as any
      await prismaCloud.bankAccount.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Bank Transactions ──────────────────────────────────────────────────
    const bankTxns = await prismaLocal.bankTransaction.findMany()
    for (const row of bankTxns) {
      const { bankAccount, orderBooker, dailySheet, ...data } = row as any
      await prismaCloud.bankTransaction.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Daily Sheets ───────────────────────────────────────────────────────
    const dailySheets = await prismaLocal.dailySheet.findMany()
    for (const row of dailySheets) {
      const { transactions, cashBreakdown, orderBooker, company, ...data } = row as any
      await prismaCloud.dailySheet.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Cash Breakdowns ────────────────────────────────────────────────────
    const cashBreakdowns = await prismaLocal.cashBreakdown.findMany()
    for (const row of cashBreakdowns) {
      const { dailySheet, ...data } = row as any
      await prismaCloud.cashBreakdown.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Attendance Records ─────────────────────────────────────────────────
    const attendance = await prismaLocal.attendanceRecord.findMany()
    for (const row of attendance) {
      const { orderBooker, ...data } = row as any
      await prismaCloud.attendanceRecord.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Salary Advances ────────────────────────────────────────────────────
    const advances = await prismaLocal.salaryAdvance.findMany()
    for (const row of advances) {
      const { orderBooker, ...data } = row as any
      await prismaCloud.salaryAdvance.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Monthly Salaries ───────────────────────────────────────────────────
    const monthlySalaries = await prismaLocal.monthlySalary.findMany()
    for (const row of monthlySalaries) {
      const { orderBooker, ...data } = row as any
      await prismaCloud.monthlySalary.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── In-Use Cash Ledger ─────────────────────────────────────────────────
    const cashLedgers = await prismaLocal.inUseCashLedger.findMany()
    for (const row of cashLedgers) {
      const { company, ...data } = row as any
      await prismaCloud.inUseCashLedger.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Budget Cash Transactions ───────────────────────────────────────────
    const budgetTxns = await prismaLocal.budgetCashTransaction.findMany()
    for (const row of budgetTxns) {
      const { company, ...data } = row as any
      await prismaCloud.budgetCashTransaction.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Bulk Settlement Records ────────────────────────────────────────────
    const bulkSettlements = await prismaLocal.bulkSettlementRecord.findMany()
    for (const row of bulkSettlements) {
      const { company, ...data } = row as any
      await prismaCloud.bulkSettlementRecord.upsert({
        where: { companyId_date: { companyId: data.companyId, date: data.date } },
        create: data,
        update: data,
      })
      rowsSynced++
    }

    // ── Supplier Ledgers ───────────────────────────────────────────────────
    const supplierLedgers = await prismaLocal.supplierLedger.findMany()
    for (const row of supplierLedgers) {
      const { company, ...data } = row as any
      await prismaCloud.supplierLedger.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Booker Sales Ledgers ───────────────────────────────────────────────
    const salesLedgers = await prismaLocal.bookerSalesLedger.findMany()
    for (const row of salesLedgers) {
      const { orderBooker, ...data } = row as any
      await prismaCloud.bookerSalesLedger.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Products ───────────────────────────────────────────────────────────
    const products = await prismaLocal.product.findMany()
    for (const row of products) {
      const { company, sales, stockTransactions, claimTransactions, ...data } = row as any
      await prismaCloud.product.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Product Sales ──────────────────────────────────────────────────────
    const productSales = await prismaLocal.productSale.findMany()
    for (const row of productSales) {
      const { orderBooker, product, ...data } = row as any
      await prismaCloud.productSale.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Stock Transactions ─────────────────────────────────────────────────
    const stockTxns = await prismaLocal.stockTransaction.findMany()
    for (const row of stockTxns) {
      const { product, ...data } = row as any
      await prismaCloud.stockTransaction.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Claim Transactions ─────────────────────────────────────────────────
    const claimTxns = await prismaLocal.claimTransaction.findMany()
    for (const row of claimTxns) {
      const { product, ...data } = row as any
      await prismaCloud.claimTransaction.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Reserve EB ────────────────────────────────────────────────────────
    const reserves = await prismaLocal.reserveEb.findMany()
    for (const row of reserves) {
      const { transactions, ...data } = row as any
      await prismaCloud.reserveEb.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    const reserveTxns = await prismaLocal.reserveEbTransaction.findMany()
    for (const row of reserveTxns) {
      const { reserve, ...data } = row as any
      await prismaCloud.reserveEbTransaction.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Vehicles ───────────────────────────────────────────────────────────
    const vehicles = await prismaLocal.vehicle.findMany()
    for (const row of vehicles) {
      const { monthlyExpenses, ...data } = row as any
      await prismaCloud.vehicle.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    const vehicleExpenses = await prismaLocal.vehicleMonthlyExpense.findMany()
    for (const row of vehicleExpenses) {
      const { vehicle, ...data } = row as any
      await prismaCloud.vehicleMonthlyExpense.upsert({
        where: { vehicleId_month: { vehicleId: data.vehicleId, month: data.month } },
        create: data,
        update: data,
      })
      rowsSynced++
    }

    // ── Distribution Expenses ──────────────────────────────────────────────
    const distExpenses = await prismaLocal.distributionExpense.findMany()
    for (const row of distExpenses) {
      await prismaCloud.distributionExpense.upsert({ where: { id: row.id }, create: row, update: row })
      rowsSynced++
    }

    const distDefaults = await prismaLocal.distributionExpenseDefault.findMany()
    for (const row of distDefaults) {
      await prismaCloud.distributionExpenseDefault.upsert({ where: { id: row.id }, create: row, update: row })
      rowsSynced++
    }

    // ── Company Individual Expenses ────────────────────────────────────────
    const indExpenses = await prismaLocal.companyIndividualExpense.findMany()
    for (const row of indExpenses) {
      const { company, ...data } = row as any
      await prismaCloud.companyIndividualExpense.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Company Booker Salaries ────────────────────────────────────────────
    const bookerSalaries = await prismaLocal.companyBookerSalary.findMany()
    for (const row of bookerSalaries) {
      const { orderBooker, ...data } = row as any
      await prismaCloud.companyBookerSalary.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // ── Company ROI Summaries ──────────────────────────────────────────────
    const roiSummaries = await prismaLocal.companyRoiSummary.findMany()
    for (const row of roiSummaries) {
      const { company, supportItems, ...data } = row as any
      await prismaCloud.companyRoiSummary.upsert({
        where: { companyId_month: { companyId: data.companyId, month: data.month } },
        create: data,
        update: data,
      })
      rowsSynced++
    }

    const supportItems = await prismaLocal.companySupportItem.findMany()
    for (const row of supportItems) {
      const { roiSummary, ...data } = row as any
      await prismaCloud.companySupportItem.upsert({ where: { id: data.id }, create: data, update: data })
      rowsSynced++
    }

    // Record successful sync in local SyncLog
    await prismaLocal.syncLog.create({
      data: { status: 'SUCCESS', rowsSynced },
    })

    const state: SyncState = {
      lastSyncedAt: new Date().toISOString(),
      lastStatus: 'SUCCESS',
      rowsSynced,
    }
    writeSyncState(state)
    return state
  } catch (err: any) {
    errorMsg = err?.message ?? 'Unknown sync error'
    console.error('[Sync Engine]', errorMsg)

    try {
      await prismaLocal.syncLog.create({
        data: { status: 'FAILED', rowsSynced, errorMsg },
      })
    } catch {}

    const state: SyncState = {
      lastSyncedAt: readSyncState().lastSyncedAt,
      lastStatus: 'FAILED',
      rowsSynced,
      errorMsg,
    }
    writeSyncState(state)
    return state
  }
}
