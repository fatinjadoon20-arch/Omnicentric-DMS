"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function createBooker(formData: FormData) {
  const name = formData.get("name") as string;
  const companyId = formData.get("companyId") as string;

  if (!name || !companyId) return { error: "Name and Company are required" };

  try {
    await prisma.orderBooker.create({
      data: { name, companyId },
    });
    revalidatePath("/bookers");
    return { success: true };
  } catch (error) {
    return { error: "Failed to create Order Booker" };
  }
}

export async function deleteBooker(id: string) {
  if (!id) return { error: "Booker ID is required" };

  try {
    // Maintain ledger history integrity by checking for daily sheets
    const sheetsCount = await prisma.dailySheet.count({
      where: { bookerId: id }
    });

    if (sheetsCount > 0) {
      return { 
        error: "Cannot delete this order booker because they have recorded Daily Sheets (financial transaction history)." 
      };
    }

    await prisma.orderBooker.delete({
      where: { id }
    });

    revalidatePath("/bookers");
    return { success: true };
  } catch (error) {
    console.error("Delete booker error:", error);
    return { error: "Failed to delete Order Booker" };
  }
}
