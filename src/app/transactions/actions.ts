"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { checkRBACDateLock } from "@/lib/auth";

export async function submitDailySheet(formData: FormData) {
  try {
    const bookerId = formData.get("bookerId") as string;
    const dateStr = formData.get("date") as string;
    const totalCash = parseFloat(formData.get("totalCash") as string);
    const previousAmount = parseFloat(formData.get("previousAmount") as string) || 0;
    const cashDeposit = parseFloat(formData.get("cashDeposit") as string) || 0;
    
    // Parse deposits (expecting JSON string of { bankId, amount }[])
    const depositsJson = formData.get("deposits") as string;
    const deposits: { bankId: string, amount: number }[] = depositsJson ? JSON.parse(depositsJson) : [];
    
    // Parse note counts
    const noteCountsJson = formData.get("noteCounts") as string;
    const noteCounts: Record<string, number> = noteCountsJson ? JSON.parse(noteCountsJson) : {};

    const sumDeposits = deposits.reduce((acc, d) => acc + d.amount, 0);
    const inUseAmount = (totalCash + previousAmount) - sumDeposits - cashDeposit; // The Equation updated

    // Run within a transaction to maintain integrity
    await prisma.$transaction(async (tx) => {
      const booker = await tx.orderBooker.findUnique({
        where: { id: bookerId },
        include: { company: true }
      });
      if (!booker) throw new Error("Booker not found");

      // 1. Create Daily Sheet
      const dailySheet = await tx.dailySheet.create({
        data: {
          bookerId,
          date: new Date(dateStr),
          totalCash,
          previousAmount,
          cashDeposit,
          inUseAmount,
          transactions: {
            create: deposits.filter(d => d.amount > 0).map(d => ({
              bankAccountId: d.bankId,
              amount: d.amount,
              type: 'DEPOSIT',
              source: 'ORDER_BOOKER',
              date: new Date(dateStr),
              bookerId: bookerId,
              status: 'PENDING'
            }))
          },
          cashBreakdown: {
            create: {
              note5000: noteCounts["5000"] || 0,
              note1000: noteCounts["1000"] || 0,
              note500: noteCounts["500"] || 0,
              note100: noteCounts["100"] || 0,
              note50: noteCounts["50"] || 0,
              note20: noteCounts["20"] || 0,
              note10: noteCounts["10"] || 0,
              coins: 0
            }
          }
        }
      });

      // 2. Update Bank Balances
      for (const d of deposits) {
        await tx.bankAccount.update({
          where: { id: d.bankId },
          data: { balance: { increment: d.amount } }
        });
      }

      // 3. Sweep InUse anomaly into Division's InUse Cash Ledger
      await tx.inUseCashLedger.upsert({
        where: { companyId: booker.companyId },
        create: {
          companyId: booker.companyId,
          balance: inUseAmount
        },
        update: {
          balance: { increment: inUseAmount }
        }
      });

      // Update cashOnHand for the booker (Total Cash collected minus deposited)
      // Actually, standard accounting for vans: they bring cash. If they don't deposit it all, it stays as cashOnHand.
      await tx.orderBooker.update({
        where: { id: bookerId },
        data: { cashOnHand: { increment: inUseAmount } }
      });

      // 4. Add to Budget Cash Ledger
      if (totalCash > 0) {
        await tx.budgetCashTransaction.create({
          data: {
            companyId: booker.companyId,
            date: new Date(dateStr),
            type: 'DEPOSIT',
            source: booker.name.toUpperCase(),
            amount: totalCash,
            description: `DAILY SETTLEMENT - TOTAL CASH`
          }
        });

        await tx.company.update({
          where: { id: booker.companyId },
          data: { budget: { increment: totalCash } }
        });
      }
    });

    revalidatePath(`/companies/[companyId]/bookers/[bookerId]`, "page");
    return { success: true };
  } catch (error) {
    console.error("Daily Sheet Error:", error);
    return { error: "Failed to process Daily Sheet." };
  }
}

export async function getSheetsByDateRange(startDateStr: string, endDateStr: string) {
  try {
    if (!startDateStr || !endDateStr) {
      return { error: "Start date and End date are required." };
    }

    const startDate = new Date(startDateStr);
    startDate.setHours(0, 0, 0, 0);

    const endDate = new Date(endDateStr);
    endDate.setHours(23, 59, 59, 999);

    const sheets = await prisma.dailySheet.findMany({
      where: {
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        orderBooker: {
          include: {
            company: true,
          },
        },
        transactions: {
          include: {
            bankAccount: true,
          },
        },
        cashBreakdown: true,
      },
      orderBy: {
        date: "desc",
      },
    });

    const settlementRecords = await prisma.bulkSettlementRecord.findMany({
      where: {
        date: {
          gte: startDate,
          lte: endDate,
        },
      }
    });

    // Make data fully serializable for server action returns
    return { 
      success: true, 
      sheets: JSON.parse(JSON.stringify(sheets)),
      settlementRecords: JSON.parse(JSON.stringify(settlementRecords))
    };
  } catch (error) {
    console.error("Failed to query sheets by date range:", error);
    return { error: "Failed to load sheets for selected duration." };
  }
}

export async function submitBulkDailySheets(
  companyId: string, 
  dateStr: string, 
  rows: any[], 
  cashBankAccountId?: string,
  globalTakenCounts?: any,
  globalTakenReason?: string
) {
  try {
    await checkRBACDateLock(dateStr, "SHIFT_MIDNIGHT");
    const targetDate = new Date(dateStr);

    await prisma.$transaction(async (tx) => {
      let totalInUseForCompany = 0;
      let totalPhysicalCash = 0;

      for (const row of rows) {
        const sumDeposits = row.deposits.reduce((acc: number, d: any) => acc + d.amount, 0);
        
        // Skip empty rows where no total cash and no deposits were logged
        if ((!row.totalCash || row.totalCash <= 0) && sumDeposits <= 0 && !row.isExternal) continue;
        
        let cashDeposit = 0;
        if (row.noteCounts) {
           cashDeposit = (row.noteCounts["5000"] || 0) * 5000 +
                         (row.noteCounts["1000"] || 0) * 1000 +
                         (row.noteCounts["500"] || 0) * 500 +
                         (row.noteCounts["100"] || 0) * 100 +
                         (row.noteCounts["50"] || 0) * 50 +
                         (row.noteCounts["20"] || 0) * 20 +
                         (row.noteCounts["10"] || 0) * 10;
        }

        totalPhysicalCash += cashDeposit;
        const inUseAmt = row.inUseAmount || 0;
        const prevAmt = row.previousAmount || 0;
        const discrepancy = (row.totalCash + prevAmt) - sumDeposits - cashDeposit - inUseAmt;

        // 1. Create Daily Sheet
        await tx.dailySheet.create({
          data: {
            bookerId: row.isExternal ? null : row.bookerId,
            externalSource: row.isExternal ? row.bookerName : null,
            companyId: row.isExternal ? companyId : null,
            date: targetDate,
            totalCash: row.totalCash,
            previousAmount: prevAmt,
            cashDeposit,
            inUseAmount: inUseAmt,
            inUseName: row.inUseName || null,
            transactions: {
              create: row.deposits.filter((d: any) => d.amount > 0).map((d: any) => ({
                bankAccountId: d.bankId,
                amount: d.amount,
                type: 'DEPOSIT',
                source: row.isExternal ? 'EXTERNAL_SOURCE' : 'ORDER_BOOKER',
                date: targetDate,
                bookerId: row.isExternal ? null : row.bookerId,
              }))
            },
            cashBreakdown: {
              create: {
                note5000: row.noteCounts["5000"] || 0,
                note1000: row.noteCounts["1000"] || 0,
                note500: row.noteCounts["500"] || 0,
                note100: row.noteCounts["100"] || 0,
                note50: row.noteCounts["50"] || 0,
                note20: row.noteCounts["20"] || 0,
                note10: row.noteCounts["10"] || 0,
                coins: 0
              }
            }
          }
        });

        // 2. Update Bank Balances
        for (const d of row.deposits) {
          if (d.amount > 0) {
            await tx.bankAccount.update({
              where: { id: d.bankId },
              data: { balance: { increment: d.amount } }
            });
          }
        }

        // 2b. Add to Budget Cash Ledger
        const bookerObj = await tx.orderBooker.findUnique({
          where: { id: row.bookerId },
          select: { name: true }
        });
        const bookerName = bookerObj ? bookerObj.name : "VAN";

        await tx.budgetCashTransaction.create({
          data: {
            companyId,
            date: targetDate,
            type: 'DEPOSIT',
            source: bookerName.toUpperCase(),
            amount: row.totalCash,
            description: `DAILY SETTLEMENT - TOTAL CASH`
          }
        });

        await tx.company.update({
          where: { id: companyId },
          data: { budget: { increment: row.totalCash } }
        });

        totalInUseForCompany += inUseAmt;

        // Update booker cashOnHand with the discrepancy (unaccounted cash)
        if (discrepancy !== 0 && !row.isExternal) {
          await tx.orderBooker.update({
            where: { id: row.bookerId },
            data: { cashOnHand: { increment: discrepancy } }
          });
        }
      }

      // 3. Save global taken cash record
      let totalTakenCash = 0;
      if (globalTakenCounts) {
        totalTakenCash = 
          (globalTakenCounts["5000"] || 0) * 5000 +
          (globalTakenCounts["1000"] || 0) * 1000 +
          (globalTakenCounts["500"] || 0) * 500 +
          (globalTakenCounts["100"] || 0) * 100 +
          (globalTakenCounts["50"] || 0) * 50 +
          (globalTakenCounts["20"] || 0) * 20 +
          (globalTakenCounts["10"] || 0) * 10;
          
        await tx.bulkSettlementRecord.upsert({
          where: {
            companyId_date: {
              companyId,
              date: targetDate
            }
          },
          create: {
            companyId,
            date: targetDate,
            takenNote5000: globalTakenCounts["5000"] || 0,
            takenNote1000: globalTakenCounts["1000"] || 0,
            takenNote500: globalTakenCounts["500"] || 0,
            takenNote100: globalTakenCounts["100"] || 0,
            takenNote50: globalTakenCounts["50"] || 0,
            takenNote20: globalTakenCounts["20"] || 0,
            takenNote10: globalTakenCounts["10"] || 0,
            takenReason: globalTakenReason || null
          },
          update: {
            takenNote5000: globalTakenCounts["5000"] || 0,
            takenNote1000: globalTakenCounts["1000"] || 0,
            takenNote500: globalTakenCounts["500"] || 0,
            takenNote100: globalTakenCounts["100"] || 0,
            takenNote50: globalTakenCounts["50"] || 0,
            takenNote20: globalTakenCounts["20"] || 0,
            takenNote10: globalTakenCounts["10"] || 0,
            takenReason: globalTakenReason || null
          }
        });
      }

      // 4. Create COMBINED CASH bank transaction if physical cash is received
      const netPhysicalCash = totalPhysicalCash - totalTakenCash;
      if (netPhysicalCash > 0 && cashBankAccountId) {
        await tx.bankTransaction.create({
          data: {
            bankAccountId: cashBankAccountId,
            amount: netPhysicalCash,
            type: 'DEPOSIT',
            source: 'COMBINED CASH',
            date: targetDate,
            status: 'PENDING'
          }
        });

        // Update target bank account balance
        await tx.bankAccount.update({
          where: { id: cashBankAccountId },
          data: { balance: { increment: netPhysicalCash } }
        });
      }

      // 4. Update division's InUse Cash Ledger
      if (totalInUseForCompany !== 0) {
        await tx.inUseCashLedger.upsert({
          where: { companyId },
          create: {
            companyId,
            balance: totalInUseForCompany
          },
          update: {
            balance: { increment: totalInUseForCompany }
          }
        });
      }
    });

    revalidatePath(`/companies/${companyId}`);
    revalidatePath(`/companies/${companyId}/bulk-settlement`);
    revalidatePath(`/transactions`);
    revalidatePath(`/cash-overview`);
    return { success: true };
  } catch (error) {
    console.error("Bulk Sheet Error:", error);
    return { error: "Failed to process bulk daily sheets." };
  }
}

// ==========================================
// BANK LEDGER ACTIONS
// ==========================================

export async function getBankLedger(companyId: string, bankAccountId: string, dateStr: string, endDateStr?: string) {
  try {
    const isAll = dateStr === "ALL";
    let whereClause: any = { bankAccountId };
    let openingBalance = 0;

    if (!isAll) {
      const startDate = new Date(dateStr);
      startDate.setHours(0, 0, 0, 0);

      let endDate = new Date(dateStr);
      endDate.setHours(23, 59, 59, 999);

      if (endDateStr) {
        endDate = new Date(endDateStr);
        endDate.setHours(23, 59, 59, 999);
      }

      whereClause.date = { gte: startDate, lte: endDate };

      // Calculate opening balance (sum of all transactions before startDate)
      const aggregateDeposits = await prisma.bankTransaction.aggregate({
        where: { bankAccountId, type: 'DEPOSIT', date: { lt: startDate } },
        _sum: { amount: true }
      });
      const aggregateWithdrawals = await prisma.bankTransaction.aggregate({
        where: { bankAccountId, type: 'WITHDRAWAL', date: { lt: startDate } },
        _sum: { amount: true }
      });
      openingBalance = (aggregateDeposits._sum.amount || 0) - (aggregateWithdrawals._sum.amount || 0);
    }

    // Fetch all order bookers to ensure they have a row
    const bookers = await prisma.orderBooker.findMany({
      where: { companyId },
      orderBy: { name: 'asc' }
    });

    // Fetch transactions for this bank and date / date range
    const transactions = await prisma.bankTransaction.findMany({
      where: whereClause,
      include: {
        orderBooker: true
      },
      orderBy: {
        date: 'asc'
      }
    });

    // Fetch all distinct dates available for this bank account
    const allDatesRaw = await prisma.bankTransaction.findMany({
      where: { bankAccountId },
      select: { date: true },
      orderBy: { date: 'desc' }
    });
    const availableDates = Array.from(new Set(allDatesRaw.map(t => t.date.toISOString().split('T')[0])));

    return { bookers, transactions, openingBalance, availableDates };
  } catch (error: any) {
    console.error("Fetch Bank Ledger Error:", error);
    return { error: error.message };
  }
}

export async function moveBankTransactionToTomorrow(transactionId: string) {
  try {
    const tx = await prisma.bankTransaction.findUnique({ where: { id: transactionId } });
    if (!tx) throw new Error("Transaction not found");
    
    const tomorrow = new Date(tx.date);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    await prisma.bankTransaction.update({
      where: { id: transactionId },
      data: { date: tomorrow }
    });
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function createManualBankTransaction(
  companyId: string, 
  bankAccountId: string, 
  dateStr: string, 
  type: 'DEPOSIT' | 'WITHDRAWAL', 
  amount: number, 
  description: string,
  bookerId?: string | null
) {
  try {
    const targetDate = new Date(dateStr);
    if (isNaN(targetDate.getTime())) throw new Error("Invalid date provided");
    
    await prisma.$transaction(async (tx) => {
      await tx.bankTransaction.create({
        data: {
          bankAccountId,
          type,
          source: 'MANUAL',
          amount,
          date: targetDate,
          description,
          bookerId: bookerId || null,
          status: 'CLEARED' // Manual entries are typically immediate
        }
      });
      
      // Update Bank Balance
      const balanceChange = type === 'DEPOSIT' ? amount : -amount;
      await tx.bankAccount.update({
        where: { id: bankAccountId },
        data: { balance: { increment: balanceChange } }
      });
    });
    
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}


export async function updateBankTransaction(
  transactionId: string,
  data: { amount: number; type: 'DEPOSIT' | 'WITHDRAWAL'; description: string; dateStr: string }
) {
  try {
    await prisma.$transaction(async (tx) => {
      const oldTx = await tx.bankTransaction.findUnique({ where: { id: transactionId } });
      if (!oldTx) throw new Error("Transaction not found");
      await checkRBACDateLock(oldTx.date, "1_DAY");
      if (oldTx.isVerified) throw new Error("Cannot edit a verified transaction. Revoke verification first.");

      // Revert old balance change
      const oldChange = oldTx.type === 'DEPOSIT' ? -oldTx.amount : oldTx.amount;
      await tx.bankAccount.update({
        where: { id: oldTx.bankAccountId },
        data: { balance: { increment: oldChange } }
      });

      // Apply new balance change
      const newChange = data.type === 'DEPOSIT' ? data.amount : -data.amount;
      await tx.bankAccount.update({
        where: { id: oldTx.bankAccountId },
        data: { balance: { increment: newChange } }
      });

      await tx.bankTransaction.update({
        where: { id: transactionId },
        data: {
          amount: data.amount,
          type: data.type,
          description: data.description,
          date: new Date(data.dateStr)
        }
      });
    });
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function toggleBankTransactionVerification(transactionId: string, verified: boolean) {
  try {
    const tx = await prisma.bankTransaction.findUnique({ where: { id: transactionId } });
    if (tx) {
      await checkRBACDateLock(tx.date, "1_DAY");
    }
    const status = verified ? 'CLEARED' : 'PENDING';
    await prisma.bankTransaction.update({
      where: { id: transactionId },
      data: { 
        status,
        isVerified: verified,
        verifiedAt: verified ? new Date() : null
      }
    });
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function getVerificationTransactions(companyId: string, bankAccountId?: string, filterStatus: 'ALL' | 'PENDING' | 'VERIFIED' = 'PENDING') {
  try {
    const bankAccounts = await prisma.bankAccount.findMany({
      where: { companyId },
      orderBy: { name: 'asc' }
    });
    const accountIds = bankAccountId && bankAccountId !== 'ALL' ? [bankAccountId] : bankAccounts.map(b => b.id);

    let whereClause: any = {
      bankAccountId: { in: accountIds }
    };
    if (filterStatus === 'PENDING') whereClause.isVerified = false;
    if (filterStatus === 'VERIFIED') whereClause.isVerified = true;

    const transactions = await prisma.bankTransaction.findMany({
      where: whereClause,
      include: {
        bankAccount: true,
        orderBooker: true
      },
      orderBy: { date: 'desc' }
    });

    return { bankAccounts, transactions };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function bulkVerifyBankTransactions(transactionIds: string[]) {
  try {
    await prisma.bankTransaction.updateMany({
      where: { id: { in: transactionIds } },
      data: {
        isVerified: true,
        status: 'CLEARED',
        verifiedAt: new Date()
      }
    });
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

// ==========================================
// BUDGET CASH LEDGER ACTIONS
// ==========================================

export async function getBudgetCashLedger(companyId: string, dateStr: string, endDateStr?: string) {
  try {
    const startDate = new Date(dateStr);
    startDate.setHours(0, 0, 0, 0);

    let endDate = new Date(dateStr);
    endDate.setHours(23, 59, 59, 999);

    if (endDateStr) {
      endDate = new Date(endDateStr);
      endDate.setHours(23, 59, 59, 999);
    }

    const dateFilter = {
      gte: startDate,
      lte: endDate
    };

    // Fetch company details
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { name: true }
    });
    if (!company) throw new Error("Company not found");

    // Fetch order bookers for manual source dropdown
    const bookers = await prisma.orderBooker.findMany({
      where: { companyId },
      orderBy: { name: 'asc' }
    });

    // Fetch budget cash transactions
    const transactions = await prisma.budgetCashTransaction.findMany({
      where: {
        companyId,
        date: dateFilter
      },
      orderBy: [
        { date: 'asc' },
        { createdAt: 'asc' }
      ]
    });

    // Calculate opening balance before startDate
    const aggregateDeposits = await prisma.budgetCashTransaction.aggregate({
      where: {
        companyId,
        type: 'DEPOSIT',
        date: { lt: startDate }
      },
      _sum: { amount: true }
    });

    const aggregateWithdrawals = await prisma.budgetCashTransaction.aggregate({
      where: {
        companyId,
        type: 'WITHDRAWAL',
        date: { lt: startDate }
      },
      _sum: { amount: true }
    });

    const openingBalance = (aggregateDeposits._sum.amount || 0) - (aggregateWithdrawals._sum.amount || 0);

    return { 
      companyName: company.name, 
      bookers: JSON.parse(JSON.stringify(bookers)), 
      transactions: JSON.parse(JSON.stringify(transactions)), 
      openingBalance 
    };
  } catch (error: any) {
    console.error("Fetch Budget Cash Ledger Error:", error);
    return { error: error.message };
  }
}

export async function createManualBudgetCashTransaction(
  companyId: string, 
  dateStr: string, 
  type: 'DEPOSIT' | 'WITHDRAWAL', 
  amount: number, 
  source: string,
  description?: string
) {
  try {
    const targetDate = new Date(dateStr);
    
    await prisma.$transaction(async (tx) => {
      await tx.budgetCashTransaction.create({
        data: {
          companyId,
          type,
          source,
          amount,
          date: targetDate,
          description: description || null
        }
      });
      
      // Update Company Budget
      const balanceChange = type === 'DEPOSIT' ? amount : -amount;
      await tx.company.update({
        where: { id: companyId },
        data: { budget: { increment: balanceChange } }
      });
    });
    
    revalidatePath(`/companies/${companyId}/budget-cash`);
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function deleteBudgetCashTransaction(companyId: string, transactionId: string) {
  try {
    await prisma.$transaction(async (tx) => {
      const transaction = await tx.budgetCashTransaction.findUnique({
        where: { id: transactionId }
      });
      if (!transaction) throw new Error("Transaction not found");
      
      // Revert Company Budget
      const balanceChange = transaction.type === 'DEPOSIT' ? -transaction.amount : transaction.amount;
      await tx.company.update({
        where: { id: transaction.companyId },
        data: { budget: { increment: balanceChange } }
      });
      
      await tx.budgetCashTransaction.delete({
        where: { id: transactionId }
      });
    });
    
    revalidatePath(`/companies/${companyId}/budget-cash`);
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}
