import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || "omnicentric-super-secret-key-change-in-prod-2026"
);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow static files, next internals, API routes, and login
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/favicon.ico") ||
    pathname.match(/\.(png|jpg|jpeg|svg|ico|css|js)$/) ||
    pathname === "/login"
  ) {
    return NextResponse.next();
  }

  // Get auth token from cookies
  const token = request.cookies.get("auth_session")?.value;

  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    const { payload } = await jwtVerify(token, SECRET_KEY);
    const role = payload.role as string;

    // SUPER_ADMIN has unrestricted access
    if (role === "SUPER_ADMIN") {
      return NextResponse.next();
    }

    // OPERATIONS_MANAGER rules
    if (role === "OPERATIONS_MANAGER") {
      const blockedForOps = [
        "/company-expenses",
        "/distribution-expenses",
        "/reserve-eb",
        "/vehicles",
        "/central-report",
        "/hr",
        "/admin",
      ];

      // Block restricted top-level routes or booker salaries inside companies
      if (
        blockedForOps.some((path) => pathname.startsWith(path)) ||
        pathname.includes("/booker-salaries")
      ) {
        return NextResponse.redirect(new URL("/", request.url));
      }

      return NextResponse.next();
    }

    // HR_MANAGER rules
    if (role === "HR_MANAGER") {
      // Allowed: dashboard home (/), hr section (/hr/*), logout/profile
      if (pathname === "/" || pathname.startsWith("/hr")) {
        return NextResponse.next();
      }
      return NextResponse.redirect(new URL("/hr/salaries", request.url));
    }

    return NextResponse.next();
  } catch (err) {
    // Token verification failed or expired
    return NextResponse.redirect(new URL("/login", request.url));
  }
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
