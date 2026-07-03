"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function updateCreditLimit(companyId: string, bookerId: string, limit: number) {
  try {
    await prisma.orderBooker.update({
      where: { id: bookerId },
      data: { creditLimit: limit }
    });
    
    revalidatePath(`/companies/${companyId}/credit-report`);
    return { success: true };
  } catch (error: any) {
    console.error("Failed to update credit limit:", error);
    return { error: error.message || "Failed to update credit limit" };
  }
}
