"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getDistributionExpenses(monthStr: string) {
  const [year, month] = monthStr.split("-").map(Number);
  
  // Date range for the month
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 1); // 1st of next month

  const expenses = await prisma.distributionExpense.findMany({
    where: {
      date: {
        gte: startDate,
        lt: endDate
      }
    },
    orderBy: {
      date: "desc"
    }
  });

  const defaults = await prisma.distributionExpenseDefault.findMany();

  const companies = await prisma.company.findMany({
    orderBy: {
      name: "asc"
    }
  });

  return {
    expenses,
    defaults,
    companies
  };
}

export async function createDistributionExpense(dateStr: string, description: string, amount: number) {
  const date = new Date(dateStr);
  
  await prisma.distributionExpense.create({
    data: {
      date,
      description,
      amount
    }
  });

  revalidatePath("/distribution-expenses");
}

export async function deleteDistributionExpense(id: string) {
  await prisma.distributionExpense.delete({
    where: { id }
  });

  revalidatePath("/distribution-expenses");
}

export async function updateCompanyPercentage(companyId: string, percentage: number) {
  await prisma.company.update({
    where: { id: companyId },
    data: {
      expensePercentage: percentage
    }
  });

  revalidatePath("/distribution-expenses");
}

export async function upsertDistributionExpense(monthStr: string, description: string, amount: number) {
  const [year, month] = monthStr.split("-").map(Number);
  const date = new Date(year, month - 1, 1);
  const nextMonthDate = new Date(year, month, 1);

  // Find if there is an existing record with the same description in this month
  const existing = await prisma.distributionExpense.findFirst({
    where: {
      description,
      date: {
        gte: date,
        lt: nextMonthDate
      }
    }
  });

  if (existing) {
    await prisma.distributionExpense.update({
      where: { id: existing.id },
      data: { amount }
    });
  } else {
    await prisma.distributionExpense.create({
      data: {
        date,
        description,
        amount
      }
    });
  }

  revalidatePath("/distribution-expenses");
}

export async function saveDefaultExpense(description: string, amount: number) {
  const existing = await prisma.distributionExpenseDefault.findUnique({
    where: { description }
  });

  if (existing) {
    await prisma.distributionExpenseDefault.update({
      where: { id: existing.id },
      data: { amount }
    });
  } else {
    await prisma.distributionExpenseDefault.create({
      data: { description, amount }
    });
  }

  revalidatePath("/distribution-expenses");
}
