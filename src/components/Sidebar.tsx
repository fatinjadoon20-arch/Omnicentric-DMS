"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getCurrentAuthSession } from "@/app/actions/auth";
import { logoutAction } from "@/app/login/actions";
import SyncStatus from "@/components/SyncStatus";

export default function Sidebar() {
  const pathname = usePathname();
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);

  useEffect(() => {
    getCurrentAuthSession().then((res) => {
      if (res) setUser(res);
    });
  }, []);

  const checkActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  const linkClass = (href: string) => {
    const isActive = checkActive(href);
    return `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
      isActive
        ? "bg-slate-900 text-white shadow-sm font-semibold"
        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
    }`;
  };

  const role = user?.role || "OPERATIONS_MANAGER";
  const isSuper = role === "SUPER_ADMIN";
  const isOps = role === "OPERATIONS_MANAGER" || isSuper;
  const isHr = role === "HR_MANAGER" || isSuper;

  const getRoleBadge = (r: string) => {
    if (r === "SUPER_ADMIN") return "👑 Super Admin";
    if (r === "HR_MANAGER") return "🧑‍💼 HR Manager";
    return "💼 Operations Manager";
  };

  return (
    <aside className="w-64 border-r border-slate-200 flex flex-col sticky top-0 h-screen bg-slate-50/50 overflow-y-auto">
      {/* Brand Header */}
      <div className="flex items-center gap-3 p-5 border-b border-slate-200/80 bg-white">
        <div className="w-9 h-9 rounded-lg bg-slate-900 text-white font-black flex items-center justify-center text-lg tracking-tight shadow-sm">
          O
        </div>
        <div>
          <h1 className="text-sm font-bold tracking-tight text-slate-900 leading-none">Omnicentric DMS</h1>
          <span className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase mt-1 block">Distribution Hub</span>
        </div>
      </div>

      {/* Quick Search Trigger */}
      <div className="p-4 pb-0">
        <button
          onClick={() => window.dispatchEvent(new Event("open-command-palette"))}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-800 rounded-xl border border-slate-200/80 shadow-xs text-xs font-semibold transition-all cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <span>🔍</span>
            <span>Quick Search...</span>
          </span>
          <kbd className="px-1.5 py-0.5 text-[9px] font-black bg-slate-100 text-slate-500 rounded border border-slate-200">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 p-4 space-y-6">
        {/* Main Section */}
        <div className="space-y-1">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-2">Core Operations</p>
          
          <Link href="/" className={linkClass("/")}>
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2v-4zM14 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2v-4z" />
            </svg>
            <span>Dashboard</span>
          </Link>

          {isOps && (
            <Link href="/companies" className={linkClass("/companies")}>
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
              <span>Companies Directory</span>
            </Link>
          )}
        </div>

        {/* Global Ledgers Section */}
        {isOps && (
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-2">Global Logs &amp; Ledgers</p>

            <Link href="/cash-overview" className={linkClass("/cash-overview")}>
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>End of Day Cash Overview</span>
            </Link>

            {isSuper && (
              <Link href="/reserve-eb" className={linkClass("/reserve-eb")}>
                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                </svg>
                <span>Reserve EB</span>
              </Link>
            )}

            <Link href="/bookers" className={linkClass("/bookers")}>
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <span>All Order Bookers</span>
            </Link>

            <Link href="/transactions" className={linkClass("/transactions")}>
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
              </svg>
              <span>Global Financial Log</span>
            </Link>
          </div>
        )}

        {/* HR & Payroll Section */}
        {isHr && (
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-2">HR & Payroll</p>
            
            <Link href="/hr/attendance" className={linkClass("/hr/attendance")}>
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span>Daily Attendance</span>
            </Link>

            <Link href="/hr/salaries" className={linkClass("/hr/salaries")}>
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Salaries Dashboard</span>
            </Link>
          </div>
        )}

        {/* Vehicles Section - Super Admin Only */}
        {isSuper && (
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-2">Vehicles</p>
            
            <Link href="/vehicles" className={linkClass("/vehicles")}>
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0zM13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10M21 16V10a2 2 0 00-2-2h-5V5M16 8h2.5L21 10.5M13 16h2" />
              </svg>
              <span>Vehicle Expenses</span>
            </Link>
          </div>
        )}

        {/* Distribution Section - Super Admin Only */}
        {isSuper && (
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-2">Distribution</p>
            
            <Link href="/distribution-expenses" className={linkClass("/distribution-expenses")}>
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
              <span>Distribution Expenses</span>
            </Link>

            <Link href="/company-expenses" className={linkClass("/company-expenses")}>
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              <span>Company Expenses</span>
            </Link>
          </div>
        )}

        {/* System Administration - Super Admin Only */}
        {isSuper && (
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-2">System Admin</p>
            
            <Link href="/admin/users" className={linkClass("/admin/users")}>
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <span>Access &amp; User RBAC</span>
            </Link>
          </div>
        )}
      </nav>

      {/* Sync Status */}
      <div className="px-2 pb-1 border-t border-slate-200/80 bg-white pt-2">
        <SyncStatus />
      </div>

      {/* User Footer & Logout */}
      <div className="p-4 border-t border-slate-200/80 bg-white">
        {user ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">{user.name}</p>
              <p className="text-[10px] font-semibold text-slate-500 truncate mt-0.5">{getRoleBadge(user.role)}</p>
            </div>
            <button
              onClick={() => logoutAction()}
              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0 cursor-pointer"
              title="Sign Out"
            >
              🚪
            </button>
          </div>
        ) : (
          <div className="text-center">
            <Link href="/login" className="text-xs font-bold text-blue-600 hover:underline">
              Sign In
            </Link>
          </div>
        )}
      </div>
    </aside>
  );
}
