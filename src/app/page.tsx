import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const session = await getSession();
  const companyCount = await prisma.company.count();
  const bookerCount = await prisma.orderBooker.count();

  const isSuper = session?.role === "SUPER_ADMIN";
  const roleName = isSuper ? "Super Admin" : session?.role === "HR_MANAGER" ? "HR Manager" : "Operations Manager";

  return (
    <div className="space-y-8 animate-fade-in font-sans">
      
      {/* Executive Welcome Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="space-y-2 relative z-10">
          <div className="flex items-center gap-2.5">
            <span className="px-3 py-1 rounded-full bg-blue-500/20 border border-blue-500/30 text-blue-300 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5">
              <span>{isSuper ? "👑" : "💼"}</span>
              <span>{roleName} Session</span>
            </span>
            <span className="text-xs font-semibold text-slate-400">● Local SQLite · Cloud Sync Active</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Welcome back, {session?.name || "Executive"}!
          </h1>
          <p className="text-xs text-slate-400 font-medium max-w-xl">
            {isSuper 
              ? "You have full unrestricted administrative oversight across all 16 distribution modules, financial ledgers, and staff access privileges."
              : "You are logged into your authorized operational division workspace with automated 24-hour ledger locks."}
          </p>
        </div>

        {isSuper && (
          <div className="shrink-0 relative z-10">
            <Link
              href="/admin/users"
              className="bg-blue-600 hover:bg-blue-500 text-white font-black px-5 py-3 rounded-2xl text-xs flex items-center gap-2 shadow-lg hover:shadow-blue-600/25 transition-all"
            >
              <span>👥 Manage Access &amp; Roles</span>
              <span>&rarr;</span>
            </Link>
          </div>
        )}
      </div>

      {/* Global Actions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Link 
          href="/daily-report"
          className="bg-white hover:bg-slate-50 border border-slate-200/80 p-6 rounded-3xl font-bold text-slate-900 shadow-sm hover:shadow-md transition-all flex items-center justify-between group"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-600 flex items-center justify-center text-2xl group-hover:scale-110 transition-transform">
              📅
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight text-slate-900">Open Daily Report</h3>
              <p className="text-xs font-medium text-slate-500">View consolidated distribution metrics</p>
            </div>
          </div>
          <span className="text-slate-400 font-bold group-hover:translate-x-1 transition-transform">&rarr;</span>
        </Link>

        {isSuper && (
          <Link 
            href="/central-report"
            className="bg-white hover:bg-slate-50 border border-slate-200/80 p-6 rounded-3xl font-bold text-slate-900 shadow-sm hover:shadow-md transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center text-2xl group-hover:scale-110 transition-transform">
                📈
              </div>
              <div>
                <h3 className="text-base font-black tracking-tight text-slate-900">Central ROI Report</h3>
                <p className="text-xs font-medium text-slate-500">Executive investment &amp; profit tracking</p>
              </div>
            </div>
            <span className="text-slate-400 font-bold group-hover:translate-x-1 transition-transform">&rarr;</span>
          </Link>
        )}

        <Link 
          href="/cash-overview"
          className="bg-white hover:bg-slate-50 border border-slate-200/80 p-6 rounded-3xl font-bold text-slate-900 shadow-sm hover:shadow-md transition-all flex items-center justify-between group"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-2xl group-hover:scale-110 transition-transform">
              💰
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight text-slate-900">End of Day Cash Log</h3>
              <p className="text-xs font-medium text-slate-500">Live physical cash vs ledger summary</p>
            </div>
          </div>
          <span className="text-slate-400 font-bold group-hover:translate-x-1 transition-transform">&rarr;</span>
        </Link>
      </div>

      {/* Directory Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200/80 p-8 rounded-3xl shadow-sm flex items-center justify-between">
          <div>
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Registered Divisions</h2>
            <p className="text-4xl font-black text-slate-900 tracking-tight">{companyCount}</p>
            <Link href="/companies" className="text-blue-600 font-bold hover:underline text-xs mt-4 inline-flex items-center gap-1">
              <span>Directory Directory &rarr;</span>
            </Link>
          </div>
          <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center text-3xl shrink-0">
            🏢
          </div>
        </div>
        
        <div className="bg-white border border-slate-200/80 p-8 rounded-3xl shadow-sm flex items-center justify-between">
          <div>
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Active Order Bookers</h2>
            <p className="text-4xl font-black text-slate-900 tracking-tight">{bookerCount}</p>
            <Link href="/bookers" className="text-blue-600 font-bold hover:underline text-xs mt-4 inline-flex items-center gap-1">
              <span>Manage Field Staff &rarr;</span>
            </Link>
          </div>
          <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center text-3xl shrink-0">
            🧑‍💼
          </div>
        </div>
      </div>

    </div>
  );
}
