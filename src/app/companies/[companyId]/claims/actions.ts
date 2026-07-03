"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function recordExpiredProducts(companyId: string, formData: FormData) {
  try {
    const dateStr = formData.get("date") as string;
    const date = dateStr ? new Date(dateStr) : new Date();
    const description = (formData.get("description") as string) || "Market Return (Expired)";

    const products = await prisma.product.findMany({ where: { companyId } });
    
    const expiredData: { productId: string, quantity: number }[] = [];
    
    for (const product of products) {
      const qtyStr = formData.get(`qty_${product.id}`) as string;
      const qty = parseInt(qtyStr, 10);
      if (!isNaN(qty) && qty > 0) {
        expiredData.push({ productId: product.id, quantity: qty });
      }
    }

    if (expiredData.length === 0) {
      return { error: "Please enter at least one quantity greater than 0" };
    }

    await prisma.$transaction(async (tx) => {
      for (const item of expiredData) {
        // Increment expiredCount
        await tx.product.update({
          where: { id: item.productId },
          data: { expiredCount: { increment: item.quantity } }
        });

        // Record transaction
        await tx.claimTransaction.create({
          data: {
            productId: item.productId,
            date,
            type: "NEW_EXPIRED",
            quantity: item.quantity,
            description
          }
        });
      }
    });

    revalidatePath(`/companies/${companyId}/claims`);
    return { success: true };
  } catch (error: any) {
    console.error("Failed to record expired products:", error);
    return { error: error.message || "Failed to record expired products" };
  }
}

export async function settleClaims(companyId: string, formData: FormData) {
  try {
    const dateStr = formData.get("date") as string;
    const date = dateStr ? new Date(dateStr) : new Date();
    const description = (formData.get("description") as string) || "Claim Settled by Supplier";

    const products = await prisma.product.findMany({ where: { companyId } });
    
    const settledData: { productId: string, productName: string, quantity: number }[] = [];
    
    for (const product of products) {
      const qtyStr = formData.get(`qty_${product.id}`) as string;
      const qty = parseInt(qtyStr, 10);
      if (!isNaN(qty) && qty > 0) {
        settledData.push({ productId: product.id, productName: product.name, quantity: qty });
      }
    }

    if (settledData.length === 0) {
      return { error: "Please enter at least one quantity greater than 0" };
    }

    // Verify sufficient expired count
    for (const product of products) {
      const itemToSettle = settledData.find(s => s.productId === product.id);
      if (itemToSettle && itemToSettle.quantity > product.expiredCount) {
        return { error: `Cannot settle ${itemToSettle.quantity} units for ${product.name}. Only ${product.expiredCount} units are pending.` };
      }
    }

    await prisma.$transaction(async (tx) => {
      for (const item of settledData) {
        // Decrement expiredCount
        await tx.product.update({
          where: { id: item.productId },
          data: { expiredCount: { decrement: item.quantity } }
        });

        // Record transaction
        await tx.claimTransaction.create({
          data: {
            productId: item.productId,
            date,
            type: "SETTLED",
            quantity: item.quantity,
            description
          }
        });
      }
    });

    revalidatePath(`/companies/${companyId}/claims`);
    return { success: true };
  } catch (error: any) {
    console.error("Failed to settle claims:", error);
    return { error: error.message || "Failed to settle claims" };
  }
}
