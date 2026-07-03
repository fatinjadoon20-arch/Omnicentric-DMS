"use server";

import { prisma } from "@/lib/prisma";
import { 
  verifyPassword, 
  signSessionToken, 
  ensureSuperAdminExists, 
  RoleType 
} from "@/lib/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function loginAction(formData: FormData) {
  const email = formData.get("email")?.toString().trim() || "";
  const password = formData.get("password")?.toString() || "";

  if (!email || !password) {
    return { error: "Please enter both email and password." };
  }

  try {
    // Automatically seed default admin if empty
    await ensureSuperAdminExists();

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.active) {
      return { error: "Invalid credentials or account deactivated." };
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return { error: "Invalid credentials." };
    }

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role as RoleType,
    });

    const cookieStore = await cookies();
    cookieStore.set("auth_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: "/",
      sameSite: "lax",
    });
  } catch (error: any) {
    if (error?.digest?.startsWith("NEXT_REDIRECT")) {
      throw error;
    }
    console.error("Login Error:", error);
    return { error: error?.message || "An unexpected error occurred during login." };
  }

  redirect("/");
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete("auth_session");
  redirect("/login");
}
