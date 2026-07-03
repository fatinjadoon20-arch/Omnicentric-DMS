"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function addSupplierLedgerEntry(companyId: string, formData: FormData) {
  try {
    const description = formData.get("description") as string;
    const invoiceAmount = parseFloat(formData.get("invoiceAmount") as string) || 0;
    const paymentAmount = parseFloat(formData.get("paymentAmount") as string) || 0;
    const dateStr = formData.get("date") as string;
    const date = dateStr ? new Date(dateStr) : new Date();
    
    if (!description.trim()) {
      return { error: "Description is required" };
    }

    if (invoiceAmount === 0 && paymentAmount === 0) {
      return { error: "Must provide either an invoice or payment amount" };
    }

    // Use transaction to update balance and create ledger entry safely
    await prisma.$transaction(async (tx) => {
      const company = await tx.company.findUnique({
        where: { id: companyId }
      });

      if (!company) {
        throw new Error("Company not found");
      }

      const newBalance = company.supplierBalance + invoiceAmount - paymentAmount;

      await tx.supplierLedger.create({
        data: {
          companyId,
          description,
          invoiceAmount,
          paymentAmount,
          balanceAfter: newBalance,
          date
        }
      });

      await tx.company.update({
        where: { id: companyId },
        data: { supplierBalance: newBalance }
      });
    });

    revalidatePath(`/companies/${companyId}/supplier-ledger`);
    return { success: true };
  } catch (error: any) {
    console.error("Failed to add supplier ledger entry:", error);
    return { error: error.message || "Failed to process entry" };
  }
}
