"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getBookerSalaries(companyId: string, monthStr: string) {
  // Fetch company info
  const company = await prisma.company.findUnique({
    where: { id: companyId }
  });

  if (!company) {
    throw new Error("Company not found");
  }

  // Fetch all order bookers belonging to the company
  const bookers = await prisma.orderBooker.findMany({
    where: { companyId },
    orderBy: { name: "asc" }
  });

  // Fetch salary sheet records for this month
  const salaries = await prisma.companyBookerSalary.findMany({
    where: {
      month: monthStr,
      orderBooker: {
        companyId
      }
    }
  });

  return {
    company,
    bookers,
    salaries
  };
}

export async function updateCompanyKgSettings(companyId: string, data: {
  enableKgIncentive?: boolean;
  gtRate?: number;
  wsRate?: number;
}) {
  await prisma.company.update({
    where: { id: companyId },
    data
  });
  revalidatePath(`/companies/${companyId}/booker-salaries`);
}

export async function upsertBookerSalary(data: {
  bookerId: string;
  month: string;
  ledgerPage?: string;
  fixedSalary?: number;
  attendance?: number;
  netSalary?: number;
  creditAmount?: number;
  gtKg?: number;
  wsKg?: number;
  companyIncentive?: number;
  mobileAllowance?: number;
}) {
  const existing = await prisma.companyBookerSalary.findUnique({
    where: {
      bookerId_month: {
        bookerId: data.bookerId,
        month: data.month
      }
    }
  });

  if (existing) {
    await prisma.companyBookerSalary.update({
      where: { id: existing.id },
      data: {
        ledgerPage: data.ledgerPage !== undefined ? data.ledgerPage : existing.ledgerPage,
        fixedSalary: data.fixedSalary !== undefined ? data.fixedSalary : existing.fixedSalary,
        attendance: data.attendance !== undefined ? data.attendance : existing.attendance,
        netSalary: data.netSalary !== undefined ? data.netSalary : existing.netSalary,
        creditAmount: data.creditAmount !== undefined ? data.creditAmount : existing.creditAmount,
        gtKg: data.gtKg !== undefined ? data.gtKg : existing.gtKg,
        wsKg: data.wsKg !== undefined ? data.wsKg : existing.wsKg,
        companyIncentive: data.companyIncentive !== undefined ? data.companyIncentive : existing.companyIncentive,
        mobileAllowance: data.mobileAllowance !== undefined ? data.mobileAllowance : existing.mobileAllowance
      }
    });
  } else {
    // Get days in month
    const [yr, mo] = data.month.split("-").map(Number);
    const daysInMonth = yr && mo ? new Date(yr, mo, 0).getDate() : 30;

    // Fetch booker for fallback values
    const booker = await prisma.orderBooker.findUnique({
      where: { id: data.bookerId }
    });

    await prisma.companyBookerSalary.create({
      data: {
        bookerId: data.bookerId,
        month: data.month,
        ledgerPage: data.ledgerPage !== undefined ? data.ledgerPage : "",
        fixedSalary: data.fixedSalary !== undefined ? data.fixedSalary : (booker?.baseSalary || 0),
        attendance: data.attendance !== undefined ? data.attendance : daysInMonth,
        netSalary: data.netSalary !== undefined ? data.netSalary : (booker?.baseSalary || 0),
        creditAmount: data.creditAmount !== undefined ? data.creditAmount : (booker?.creditBalance || 0),
        gtKg: data.gtKg !== undefined ? data.gtKg : 0,
        wsKg: data.wsKg !== undefined ? data.wsKg : 0,
        companyIncentive: data.companyIncentive !== undefined ? data.companyIncentive : 0,
        mobileAllowance: data.mobileAllowance !== undefined ? data.mobileAllowance : 0
      }
    });
  }

  // Find companyId to revalidate path
  const booker = await prisma.orderBooker.findUnique({
    where: { id: data.bookerId },
    select: { companyId: true }
  });

  if (booker) {
    revalidatePath(`/companies/${booker.companyId}/booker-salaries`);
    revalidatePath("/company-expenses");
  }
}
