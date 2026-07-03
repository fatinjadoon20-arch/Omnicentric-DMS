"use server";

import { getSession } from "@/lib/auth";

export async function getCurrentAuthSession() {
  const session = await getSession();
  if (!session) return null;
  return {
    userId: session.userId,
    email: session.email,
    name: session.name,
    role: session.role,
  };
}
