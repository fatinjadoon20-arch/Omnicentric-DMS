"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function createCompany(formData: FormData) {
  const name = formData.get("name") as string;
  const code = formData.get("code") as string;
  const contact = formData.get("contact") as string;

  if (!name || !code || !contact) return { error: "All fields are required" };

  try {
    await prisma.company.create({
      data: { name, code, contact },
    });
    revalidatePath("/companies");
    return { success: true };
  } catch (error) {
    return { error: "Failed to create company (code or name might already exist)" };
  }
}

export async function toggleCompanyStatus(id: string, currentStatus: boolean) {
  await prisma.company.update({
    where: { id },
    data: { active: !currentStatus },
  });
  revalidatePath("/companies");
}

export async function createBankAccount(formData: FormData) {
  const companyId = formData.get("companyId") as string;
  const name = formData.get("name") as string;

  if (!companyId || !name) return { error: "Name is required" };

  try {
    await prisma.bankAccount.create({
      data: {
        companyId,
        name: name.toUpperCase(),
        balance: 0,
      },
    });
    revalidatePath(`/companies/${companyId}`);
    return { success: true };
  } catch (error: any) {
    return { error: error.message || "Failed to create bank account" };
  }
}

export async function deleteBankAccount(companyId: string, bankAccountId: string) {
  try {
    await prisma.bankAccount.delete({
      where: { id: bankAccountId }
    });
    revalidatePath(`/companies/${companyId}`);
    return { success: true };
  } catch (error: any) {
    console.error("Delete Bank Account Error:", error);
    return { error: error.message || "Failed to delete bank account" };
  }
}
