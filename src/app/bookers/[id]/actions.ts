"use server";

import { PrismaClient } from "@prisma/client";
import { revalidatePath } from "next/cache";

const prisma = new PrismaClient();

export async function addSalesLedgerEntry(bookerId: string, formData: FormData) {
  try {
    const totalSale = parseFloat(formData.get("totalSale") as string) || 0;
    const creditAmount = parseFloat(formData.get("creditAmount") as string) || 0;
    const receivedAmount = parseFloat(formData.get("receivedAmount") as string) || 0;
    
    // We use a transaction to safely update both the OrderBooker and create the Ledger entry
    const result = await prisma.$transaction(async (tx) => {
      // Get current booker
      const booker = await tx.orderBooker.findUnique({
        where: { id: bookerId }
      });
      
      if (!booker) {
        throw new Error("Booker not found");
      }
      
      const newBalance = booker.creditBalance + creditAmount - receivedAmount;
      
      // Create ledger entry
      const ledgerEntry = await tx.bookerSalesLedger.create({
        data: {
          bookerId,
          totalSale,
          creditAmount,
          receivedAmount,
          balanceAfter: newBalance
        }
      });
      
      // Update booker balance
      await tx.orderBooker.update({
        where: { id: bookerId },
        data: { creditBalance: newBalance }
      });
      
      return ledgerEntry;
    });
    
    revalidatePath(`/bookers/${bookerId}`);
    return { success: true };
  } catch (error: any) {
    console.error("Failed to add sales ledger entry:", error);
    return { error: error.message || "Failed to process entry" };
  }
}

export async function updateCreditLimit(bookerId: string, limit: number) {
  try {
    await prisma.orderBooker.update({
      where: { id: bookerId },
      data: { creditLimit: limit }
    });
    
    revalidatePath(`/bookers/${bookerId}`);
    return { success: true };
  } catch (error: any) {
    console.error("Failed to update credit limit:", error);
    return { error: error.message || "Failed to update credit limit" };
  }
}
