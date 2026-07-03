"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function addProduct(companyId: string, formData: FormData) {
  try {
    const name = formData.get("name") as string;
    const priceStr = formData.get("price") as string;
    const price = priceStr ? parseFloat(priceStr) : 0;
    
    if (!name) return { error: "Name is required" };

    await prisma.product.create({
      data: {
        companyId,
        name,
        price
      }
    });

    revalidatePath(`/companies/${companyId}/product-sales`);
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function editProductPrice(companyId: string, productId: string, formData: FormData) {
  try {
    const priceStr = formData.get("price") as string;
    const price = priceStr ? parseFloat(priceStr) : 0;

    await prisma.product.update({
      where: { id: productId },
      data: { price }
    });

    revalidatePath(`/companies/${companyId}/product-sales`);
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function deleteProduct(companyId: string, productId: string) {
  try {
    await prisma.product.delete({
      where: { id: productId, companyId }
    });

    revalidatePath(`/companies/${companyId}/product-sales`);
    return { success: true };
  } catch (error: any) {
    return { error: error.message || "Failed to delete product" };
  }
}

export async function recordProductSales(companyId: string, formData: FormData) {
  try {
    const dateStr = formData.get("date") as string;
    const date = dateStr ? new Date(dateStr) : new Date();

    const products = await prisma.product.findMany({ where: { companyId } });
    const bookers = await prisma.orderBooker.findMany({ where: { companyId } });
    
    // Process quantities
    const salesData: { bookerId: string, productId: string, quantity: number }[] = [];
    
    for (const booker of bookers) {
      for (const product of products) {
        const qtyStr = formData.get(`qty_${booker.id}_${product.id}`) as string;
        const qty = parseInt(qtyStr, 10);
        if (!isNaN(qty) && qty > 0) {
          salesData.push({ bookerId: booker.id, productId: product.id, quantity: qty });
        }
      }
    }

    if (salesData.length === 0) {
      return { error: "Please enter at least one quantity greater than 0" };
    }

    // Verify stock
    for (const product of products) {
      const totalQtyToSell = salesData.filter(s => s.productId === product.id).reduce((sum, s) => sum + s.quantity, 0);
      if (totalQtyToSell > product.stockCount) {
        return { error: `Insufficient stock for ${product.name}. Required: ${totalQtyToSell}, Available: ${product.stockCount}` };
      }
    }

    // Insert all sales and deduct stock
    await prisma.$transaction(async (tx) => {
      const productSalesTotals = new Map<string, number>();

      for (const sale of salesData) {
        // Create ProductSale
        await tx.productSale.create({
          data: {
            bookerId: sale.bookerId,
            productId: sale.productId,
            date,
            quantity: sale.quantity
          }
        });

        const current = productSalesTotals.get(sale.productId) || 0;
        productSalesTotals.set(sale.productId, current + sale.quantity);
      }

      // Deduct stock and create StockTransaction
      for (const [productId, totalQty] of productSalesTotals.entries()) {
        await tx.product.update({
          where: { id: productId },
          data: { stockCount: { decrement: totalQty } }
        });

        await tx.stockTransaction.create({
          data: {
            productId,
            date,
            type: "DEDUCTION",
            quantity: totalQty,
            description: "Daily Sales Deduction"
          }
        });
      }
    });

    revalidatePath(`/companies/${companyId}/product-sales`);
    revalidatePath(`/companies/${companyId}/inventory`);
    return { success: true };
  } catch (error: any) {
    console.error("Failed to record product sales:", error);
    return { error: error.message || "Failed to record sales" };
  }
}
