"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function receiveStock(companyId: string, formData: FormData) {
  try {
    const dateStr = formData.get("date") as string;
    const date = dateStr ? new Date(dateStr) : new Date();
    const description = (formData.get("description") as string) || "Supplier Delivery";

    const products = await prisma.product.findMany({ where: { companyId } });
    
    const stockData: { productId: string, quantity: number }[] = [];
    
    for (const product of products) {
      const qtyStr = formData.get(`qty_${product.id}`) as string;
      const qty = parseInt(qtyStr, 10);
      if (!isNaN(qty) && qty > 0) {
        stockData.push({ productId: product.id, quantity: qty });
      }
    }

    if (stockData.length === 0) {
      return { error: "Please enter at least one quantity greater than 0" };
    }

    await prisma.$transaction(async (tx) => {
      for (const item of stockData) {
        // Increment stock
        await tx.product.update({
          where: { id: item.productId },
          data: { stockCount: { increment: item.quantity } }
        });

        // Record transaction
        await tx.stockTransaction.create({
          data: {
            productId: item.productId,
            date,
            type: "ADDITION",
            quantity: item.quantity,
            description
          }
        });
      }
    });

    revalidatePath(`/companies/${companyId}/inventory`);
    return { success: true };
  } catch (error: any) {
    console.error("Failed to receive stock:", error);
    return { error: error.message || "Failed to receive stock" };
  }
}
