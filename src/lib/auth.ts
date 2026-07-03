import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || "omnicentric-super-secret-key-change-in-prod-2026"
);

export type RoleType = "SUPER_ADMIN" | "OPERATIONS_MANAGER" | "HR_MANAGER";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: RoleType;
  [key: string]: any;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(SECRET_KEY);
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET_KEY);
    return payload as unknown as SessionPayload;
  } catch (error) {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth_session")?.value;
    if (!token) return null;
    return await verifySessionToken(token);
  } catch (error) {
    return null;
  }
}

export async function hashPassword(password: string): Promise<string> {
  return await bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return await bcrypt.compare(password, hash);
}

export async function ensureSuperAdminExists(): Promise<void> {
  try {
    const count = await prisma.user.count();
    if (count === 0) {
      const hashed = await hashPassword("admin123");
      await prisma.user.create({
        data: {
          email: "admin@omnicentric.com",
          name: "Super Admin",
          passwordHash: hashed,
          role: "SUPER_ADMIN",
          active: true,
        },
      });
      console.log("Seeded default SUPER_ADMIN user: admin@omnicentric.com / admin123");
    }
  } catch (err) {
    console.error("Error ensuring super admin exists:", err);
  }
}

export async function checkRBACDateLock(
  recordDateStr: string | Date,
  lockType: "1_DAY" | "SHIFT_MIDNIGHT" = "SHIFT_MIDNIGHT"
): Promise<void> {
  const session = await getSession();
  if (!session || session.role === "SUPER_ADMIN") {
    return; // Super Admin has unrestricted access
  }

  const recordDate = new Date(recordDateStr);
  if (isNaN(recordDate.getTime())) return;

  const now = new Date();

  if (lockType === "1_DAY") {
    const diffMs = now.getTime() - recordDate.getTime();
    const oneDayMs = 24 * 60 * 60 * 1000;
    if (diffMs > oneDayMs) {
      throw new Error(
        "RBAC Lock: Bank ledger transactions older than 1 day cannot be modified. Only Super Admin can edit historical entries."
      );
    }
  } else if (lockType === "SHIFT_MIDNIGHT") {
    const recordDay = recordDate.toISOString().slice(0, 10);
    const todayDay = now.toISOString().slice(0, 10);
    if (recordDay < todayDay) {
      throw new Error(
        "RBAC Lock: Daily shift has concluded. Historical modifications from past days require Super Admin authorization."
      );
    }
  }
}

