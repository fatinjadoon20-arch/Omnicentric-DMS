"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function processReserveTransaction(reserveId: string, formData: FormData) {
  try {
    const type = formData.get("type") as string;
    const source = formData.get("source") as string;
    const amountStr = formData.get("amount") as string;
    const amount = parseFloat(amountStr);

    if (!source || isNaN(amount) || amount <= 0) {
      throw new Error("Invalid source or amount");
    }

    if (type !== "DEPOSIT" && type !== "WITHDRAWAL") {
      throw new Error("Invalid transaction type");
    }

    await prisma.$transaction(async (tx) => {
      const reserve = await tx.reserveEb.findUnique({
        where: { id: reserveId }
      });

      if (!reserve) throw new Error("Reserve account not found");

      const balanceChange = type === "DEPOSIT" ? amount : -amount;
      const newBalance = reserve.balance + balanceChange;

      // Update balance
      await tx.reserveEb.update({
        where: { id: reserveId },
        data: { balance: newBalance }
      });

      // Log transaction
      await tx.reserveEbTransaction.create({
        data: {
          reserveId,
          type,
          source,
          amount,
          balanceAfter: newBalance,
        }
      });
    });

    revalidatePath("/reserve-eb");
    return { success: true };
  } catch (error: any) {
    console.error("Reserve transaction error:", error);
    return { error: error.message || "Failed to process transaction" };
  }
}
