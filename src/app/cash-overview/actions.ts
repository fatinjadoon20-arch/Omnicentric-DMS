"use server";

import { prisma } from "@/lib/prisma";

export async function getCashOverviewByDate(dateStr: string) {
  try {
    if (!dateStr) {
      return { error: "Date is required." };
    }

    const targetDate = new Date(dateStr);
    targetDate.setHours(0, 0, 0, 0);

    const endDate = new Date(dateStr);
    endDate.setHours(23, 59, 59, 999);

    const breakdowns = await prisma.cashBreakdown.findMany({
      where: {
        dailySheet: {
          date: {
            gte: targetDate,
            lte: endDate,
          }
        }
      },
      include: {
        dailySheet: {
          include: {
            orderBooker: {
              include: {
                company: true
              }
            }
          }
        }
      }
    });

    return { 
      success: true, 
      breakdowns: JSON.parse(JSON.stringify(breakdowns)) 
    };
  } catch (error) {
    console.error("Failed to query cash breakdown:", error);
    return { error: "Failed to load cash overview for the selected date." };
  }
}
