"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { checkRBACDateLock } from "@/lib/auth";

export async function getAttendanceForDate(dateStr: string) {
  // Parse YYYY-MM-DD
  const date = new Date(dateStr);
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + 1);

  return await prisma.attendanceRecord.findMany({
    where: {
      date: {
        gte: date,
        lt: nextDate
      }
    }
  });
}

export async function saveAttendance(dateStr: string, records: { bookerId: string; shifts: number }[]) {
  await checkRBACDateLock(dateStr, "SHIFT_MIDNIGHT");
  const date = new Date(dateStr);

  await prisma.$transaction(async (tx) => {
    // We update or create
    for (const record of records) {
      if (record.shifts > 0) {
        // Upsert
        const existing = await tx.attendanceRecord.findFirst({
          where: {
            bookerId: record.bookerId,
            date: {
              gte: date,
              lt: new Date(date.getTime() + 24 * 60 * 60 * 1000)
            }
          }
        });

        if (existing) {
          await tx.attendanceRecord.update({
            where: { id: existing.id },
            data: { shifts: record.shifts }
          });
        } else {
          await tx.attendanceRecord.create({
            data: {
              bookerId: record.bookerId,
              date: date,
              shifts: record.shifts
            }
          });
        }
      } else {
        // If shifts == 0, we can optionally delete existing record
        const existing = await tx.attendanceRecord.findFirst({
          where: {
            bookerId: record.bookerId,
            date: {
              gte: date,
              lt: new Date(date.getTime() + 24 * 60 * 60 * 1000)
            }
          }
        });
        if (existing) {
          await tx.attendanceRecord.delete({ where: { id: existing.id } });
        }
      }
    }
  });

  revalidatePath('/hr/attendance');
  revalidatePath('/hr/salaries');
}

export async function createSalaryAdvance(bookerId: string, dateStr: string, amount: number, reason: string) {
  const date = new Date(dateStr);
  await prisma.salaryAdvance.create({
    data: {
      bookerId,
      date,
      amount,
      reason: reason || "Advance taken"
    }
  });

  revalidatePath('/hr/attendance');
  revalidatePath('/hr/salaries');
}

export async function getSalaryAdvancesForDate(dateStr: string) {
  const date = new Date(dateStr);
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + 1);

  return await prisma.salaryAdvance.findMany({
    where: {
      date: {
        gte: date,
        lt: nextDate
      }
    },
    include: {
      orderBooker: true
    },
    orderBy: {
      createdAt: 'desc'
    }
  });
}

export async function deleteSalaryAdvance(id: string) {
  await prisma.salaryAdvance.delete({
    where: { id }
  });

  revalidatePath('/hr/attendance');
  revalidatePath('/hr/salaries');
}
