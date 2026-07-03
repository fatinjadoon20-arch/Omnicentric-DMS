"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getCompanyExpensesData(companyId: string, monthStr: string) {
  const [year, month] = monthStr.split("-").map(Number);
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 1);

  // Fetch all companies for the dropdown
  const companies = await prisma.company.findMany({
    orderBy: { name: "asc" }
  });

  // Target company
  const company = companyId ? companies.find(c => c.id === companyId) : companies[0];

  const actualCompanyId = company?.id || "";

  // Fetch company direct individual expenses for this month
  const individualExpenses = await prisma.companyIndividualExpense.findMany({
    where: {
      companyId: actualCompanyId,
      month: monthStr
    }
  });

  // Fetch distribution expenses for this month
  const distributionExpenses = await prisma.distributionExpense.findMany({
    where: {
      date: {
        gte: startDate,
        lt: endDate
      }
    }
  });

  // Fetch distribution defaults
  const distributionDefaults = await prisma.distributionExpenseDefault.findMany();

  return {
    companies,
    selectedCompany: company || null,
    individualExpenses,
    distributionExpenses,
    distributionDefaults
  };
}

export async function upsertCompanyIndividualExpense(companyId: string, monthStr: string, description: string, amount: number) {
  const existing = await prisma.companyIndividualExpense.findFirst({
    where: {
      companyId,
      month: monthStr,
      description
    }
  });

  if (existing) {
    await prisma.companyIndividualExpense.update({
      where: { id: existing.id },
      data: { amount }
    });
  } else {
    await prisma.companyIndividualExpense.create({
      data: {
        companyId,
        month: monthStr,
        description,
        amount
      }
    });
  }

  revalidatePath("/company-expenses");
}

export async function deleteCompanyIndividualExpense(id: string) {
  await prisma.companyIndividualExpense.delete({
    where: { id }
  });

  revalidatePath("/company-expenses");
}

export async function getCompanyRoiSummary(companyId: string, monthStr: string) {
  if (!companyId) return null;

  let summary = await prisma.companyRoiSummary.findUnique({
    where: {
      companyId_month: {
        companyId,
        month: monthStr
      }
    },
    include: {
      supportItems: {
        orderBy: { createdAt: "asc" }
      }
    }
  });

  if (!summary) {
    summary = await prisma.companyRoiSummary.create({
      data: {
        companyId,
        month: monthStr,
        tradeValue: 0,
        invoiceValue: 0,
        passOn: 0,
        investment: 0,
        supportItems: {
          create: [
            { head: "ORDER BOOKER", qty: 4, rate: 0, amount: 0 },
            { head: "Merchandiser", qty: 1, rate: -8500, amount: -8500 },
            { head: "VANS", qty: 3, rate: 0, amount: 0 },
            { head: "RDP", qty: 1, rate: 0, amount: 0 },
            { head: "SALE FLOW", qty: 1, rate: -3500, amount: -3500 },
            { head: "EFU PER MONTH", qty: 1, rate: -518.75, amount: -519 },
            { head: "CLAME AMOUNT", qty: 1, rate: 0, amount: 0 }
          ]
        }
      },
      include: {
        supportItems: {
          orderBy: { createdAt: "asc" }
        }
      }
    });
  }

  // Calculate Order Booker salaries total for this company and month
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  const bookers = await prisma.orderBooker.findMany({ where: { companyId } });
  const salaries = await prisma.companyBookerSalary.findMany({
    where: { month: monthStr, orderBooker: { companyId } }
  });

  const [yr, mo] = monthStr.split("-").map(Number);
  const daysInMonth = yr && mo ? new Date(yr, mo, 0).getDate() : 30;
  const gtRate = company?.gtRate !== undefined ? company.gtRate : 0.30;
  const wsRate = company?.wsRate !== undefined ? company.wsRate : 0.15;

  let totalBookerSalary = 0;
  for (const b of bookers) {
    const sal = salaries.find(s => s.bookerId === b.id);
    const netSalary = sal ? sal.netSalary : (b.baseSalary || 0);
    const gtKg = sal ? (sal.gtKg || 0) : 0;
    const wsKg = sal ? (sal.wsKg || 0) : 0;
    const companyIncentive = sal ? (sal.companyIncentive || 0) : 0;
    const kgInc = Math.round(((gtKg * gtRate) + (wsKg * wsRate)) * 100) / 100;
    const totalSal = Math.round((netSalary + kgInc + companyIncentive) * 100) / 100;
    totalBookerSalary += totalSal;
  }
  totalBookerSalary = Math.round(totalBookerSalary);

  const orderBookerItem = summary.supportItems.find(i => i.head.toUpperCase() === "ORDER BOOKER");
  const qty = bookers.length;
  const rate = qty > 0 ? Math.round(totalBookerSalary / qty) : 0;

  if (orderBookerItem) {
    if (orderBookerItem.qty !== qty || orderBookerItem.rate !== rate || orderBookerItem.amount !== totalBookerSalary) {
      const updatedItem = await prisma.companySupportItem.update({
        where: { id: orderBookerItem.id },
        data: { qty, rate, amount: totalBookerSalary }
      });
      orderBookerItem.qty = updatedItem.qty;
      orderBookerItem.rate = updatedItem.rate;
      orderBookerItem.amount = updatedItem.amount;
    }
  } else {
    const newItem = await prisma.companySupportItem.create({
      data: {
        roiSummaryId: summary.id,
        head: "ORDER BOOKER",
        qty,
        rate,
        amount: totalBookerSalary
      }
    });
    summary.supportItems.unshift(newItem);
  }

  return summary;
}

export async function updateRoiSummaryValues(summaryId: string, data: { tradeValue?: number; invoiceValue?: number; passOn?: number; investment?: number }) {
  await prisma.companyRoiSummary.update({
    where: { id: summaryId },
    data
  });
  revalidatePath("/company-expenses");
}

export async function upsertSupportItem(summaryId: string, itemId: string | null, data: { head: string; qty: number; rate: number; amount: number }) {
  if (itemId) {
    await prisma.companySupportItem.update({
      where: { id: itemId },
      data
    });
  } else {
    await prisma.companySupportItem.create({
      data: {
        roiSummaryId: summaryId,
        ...data
      }
    });
  }
  revalidatePath("/company-expenses");
}

export async function deleteSupportItem(itemId: string) {
  await prisma.companySupportItem.delete({
    where: { id: itemId }
  });
  revalidatePath("/company-expenses");
}

export async function getCentralCompanyReport(monthStr: string) {
  try {
    const companies = await prisma.company.findMany({
      orderBy: { name: "asc" }
    });

    const reportData = [];

    for (const company of companies) {
      const expensesData = await getCompanyExpensesData(company.id, monthStr);
      const roiSummary = await getCompanyRoiSummary(company.id, monthStr);

      // Predefined Expense Categories — must match CompanyExpensesClient.tsx
      const EXPENSE_CATEGORIES = [
        "RENT", "LODERS", "TAX LAWYER", "VANS", "ACCOUNTANT", "CASHIER BASIT",
        "GUARD GUL HAMEED", "OFFICE BOY", "ELECTRICITY + SOLAR", "TELEPHONE",
        "REFRESHMENT+GAS", "STATIONARY", "FOOD+LABOUR+S S+EOBI", "SOCIAL SECURITY",
        "LISENCE 20+20+8", "MASK+ DETTOL+ MIS", "SUPERV", "CANT BORD",
        "REPARING", "PRINTER", "EOBI", "POLICE", "EXCISE PROF TAX"
      ];

      const { individualExpenses, distributionExpenses, distributionDefaults } = expensesData;
      const percentage = company.expensePercentage || 0;

      const predefinedRows = EXPENSE_CATEGORIES.map(category => {
        const distOverride = distributionExpenses.find(e => e.description.toUpperCase() === category.toUpperCase());
        const distDefault = distributionDefaults.find(d => d.description.toUpperCase() === category.toUpperCase());
        const hasDefault = distDefault && distDefault.amount > 0;
        const distAmount = hasDefault ? distDefault.amount : (distOverride ? distOverride.amount : 0);
        const calculatedShare = distAmount * (percentage / 100);
        const indExpense = individualExpenses.find(e => e.description.toUpperCase() === category.toUpperCase());
        const individualAmount = indExpense ? indExpense.amount : 0;
        return { calculatedShare, individualAmount, totalCost: calculatedShare + individualAmount };
      });

      const predefinedCategories = EXPENSE_CATEGORIES.map(c => c.toUpperCase());
      const extDistExpenses = distributionExpenses.filter(e => !predefinedCategories.includes(e.description.toUpperCase()));
      
      const sharedExternalRows = extDistExpenses.map(ext => {
        const distAmount = ext.amount;
        const calculatedShare = distAmount * (percentage / 100);
        const indExpense = individualExpenses.find(e => e.description.toUpperCase() === ext.description.toUpperCase());
        const individualAmount = indExpense ? indExpense.amount : 0;
        return { calculatedShare, individualAmount, totalCost: calculatedShare + individualAmount };
      });

      const customIndExpenses = individualExpenses.filter(e => {
        const isPredef = predefinedCategories.includes(e.description.toUpperCase());
        const isSharedExt = extDistExpenses.some(ext => ext.description.toUpperCase() === e.description.toUpperCase());
        return !isPredef && !isSharedExt;
      });

      const customIndividualRows = customIndExpenses.map(ind => ({
        calculatedShare: 0, individualAmount: ind.amount, totalCost: ind.amount
      }));

      const allRows = [...predefinedRows, ...sharedExternalRows, ...customIndividualRows];
      const totalExpense = allRows.reduce((sum, r) => sum + r.totalCost, 0);

      const tradeVal = roiSummary?.tradeValue || 0;
      const invoiceVal = roiSummary?.invoiceValue || 0;
      const passOnVal = roiSummary?.passOn || 0;
      const investmentVal = roiSummary?.investment || 0;

      const marginAmount = tradeVal - invoiceVal;
      const marginRate = invoiceVal > 0 ? ((tradeVal - invoiceVal) / invoiceVal) * 100 : 0;

      const supportItems = roiSummary?.supportItems || [];
      const netSupport = supportItems.reduce((sum, item) => sum + item.amount, 0);
      const positiveSupport = supportItems.filter(i => i.amount > 0).reduce((sum, item) => sum + item.amount, 0);
      const supportDeductions = Math.abs(supportItems.filter(i => i.amount < 0).reduce((sum, item) => sum + item.amount, 0));

      const totalMargin = marginAmount - passOnVal + netSupport;
      const netSavings = totalMargin - totalExpense;
      const roiPercent = investmentVal > 0 ? (netSavings / investmentVal) * 100 : (invoiceVal > 0 ? (netSavings / invoiceVal) * 100 : 0);

      reportData.push({
        companyId: company.id,
        companyName: company.name,
        companyCode: company.code,
        tradeVal,
        invoiceVal,
        marginAmount,
        marginRate,
        passOnVal,
        investmentVal,
        netSupport,
        positiveSupport,
        supportDeductions,
        totalMargin,
        totalExpense,
        netSavings,
        roiPercent
      });
    }

    const totals = reportData.reduce((acc, r) => {
      acc.investmentVal += r.investmentVal;
      acc.netSavings += r.netSavings;
      acc.tradeVal += r.tradeVal;
      acc.invoiceVal += r.invoiceVal;
      acc.marginAmount += r.marginAmount;
      acc.totalExpense += r.totalExpense;
      acc.totalMargin += r.totalMargin;
      return acc;
    }, { investmentVal: 0, netSavings: 0, tradeVal: 0, invoiceVal: 0, marginAmount: 0, totalExpense: 0, totalMargin: 0 });

    const overallRoiPercent = totals.investmentVal > 0 
      ? (totals.netSavings / totals.investmentVal) * 100 
      : (totals.invoiceVal > 0 ? (totals.netSavings / totals.invoiceVal) * 100 : 0);

    const avgMarginRate = totals.invoiceVal > 0 ? (totals.marginAmount / totals.invoiceVal) * 100 : 0;

    return {
      companies: reportData,
      totals: {
        ...totals,
        overallRoiPercent,
        avgMarginRate
      }
    };
  } catch (error: any) {
    console.error("Central Report Error:", error);
    return { error: error.message };
  }
}


