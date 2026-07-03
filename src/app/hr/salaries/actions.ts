"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function getSalariesData(monthStr: string) {
  // monthStr is "YYYY-MM"
  const [year, month] = monthStr.split("-").map(Number);
  
  // Date range for the month
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 1); // 1st of next month

  // Previous month string
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonthStr = `${prevYear}-${prevMonth.toString().padStart(2, "0")}`;

  const employees = await prisma.orderBooker.findMany({
    orderBy: [
      { designation: 'asc' },
      { name: 'asc' }
    ]
  });

  const attendance = await prisma.attendanceRecord.findMany({
    where: {
      date: {
        gte: startDate,
        lt: endDate
      }
    }
  });

  const advances = await prisma.salaryAdvance.findMany({
    where: {
      date: {
        gte: startDate,
        lt: endDate
      }
    }
  });

  const prevSalaries = await prisma.monthlySalary.findMany({
    where: { month: prevMonthStr }
  });

  const currentSalaries = await prisma.monthlySalary.findMany({
    where: { month: monthStr }
  });

  return {
    employees,
    attendance,
    advances,
    prevSalaries,
    currentSalaries,
    daysInMonth: new Date(year, month, 0).getDate()
  };
}

export async function saveAdvance(bookerId: string, monthStr: string, amount: number) {
  const [year, month] = monthStr.split("-").map(Number);
  // Just save it on the 1st of the month for simplicity
  const date = new Date(year, month - 1, 1);

  // For this simple implementation, we just create a new advance record
  await prisma.salaryAdvance.create({
    data: {
      bookerId,
      date,
      amount,
      reason: "Monthly Manual Advance Entry"
    }
  });
  
  revalidatePath('/hr/salaries');
}

export async function saveCurrentSalary(bookerId: string, monthStr: string, baseSalary: number) {
  const existing = await prisma.monthlySalary.findFirst({
    where: { bookerId, month: monthStr }
  });

  if (existing) {
    await prisma.monthlySalary.update({
      where: { id: existing.id },
      data: { baseSalary }
    });
  } else {
    await prisma.monthlySalary.create({
      data: {
        bookerId,
        month: monthStr,
        baseSalary
      }
    });
  }

  // Also update their default baseSalary in OrderBooker profile
  await prisma.orderBooker.update({
    where: { id: bookerId },
    data: { baseSalary }
  });

  revalidatePath('/hr/salaries');
}

export async function updateEmployeeDetails(bookerId: string, name: string, designation: string) {
  await prisma.orderBooker.update({
    where: { id: bookerId },
    data: { name, designation }
  });
  
  revalidatePath('/hr/salaries');
  revalidatePath('/hr/attendance');
}
