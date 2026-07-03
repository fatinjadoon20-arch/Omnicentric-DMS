"use server";

import { prisma } from "@/lib/prisma";
import { getSession, hashPassword } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export async function getUsers() {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    return { error: "Unauthorized access." };
  }

  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
    });
    return { users: JSON.parse(JSON.stringify(users)) };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function createUserAction(formData: FormData) {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    return { error: "Unauthorized access." };
  }

  const name = formData.get("name")?.toString().trim() || "";
  const email = formData.get("email")?.toString().trim() || "";
  const password = formData.get("password")?.toString() || "";
  const role = formData.get("role")?.toString() || "OPERATIONS_MANAGER";

  if (!name || !email || !password) {
    return { error: "All fields are required." };
  }

  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return { error: "A user with this email already exists." };
    }

    const hashed = await hashPassword(password);
    await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: hashed,
        role,
        active: true,
      },
    });

    revalidatePath("/admin/users");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function toggleUserStatus(userId: string, currentStatus: boolean) {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    return { error: "Unauthorized access." };
  }

  try {
    await prisma.user.update({
      where: { id: userId },
      data: { active: !currentStatus },
    });
    revalidatePath("/admin/users");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function deleteUserAction(userId: string) {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    return { error: "Unauthorized access." };
  }

  try {
    await prisma.user.delete({
      where: { id: userId },
    });
    revalidatePath("/admin/users");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function changeUserPasswordAction(userId: string, newPassword: string) {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    return { error: "Unauthorized access." };
  }

  if (!newPassword || newPassword.length < 4) {
    return { error: "Password must be at least 4 characters long." };
  }

  try {
    const hashed = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: hashed },
    });
    revalidatePath("/admin/users");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}
