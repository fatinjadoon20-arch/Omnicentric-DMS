export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import CompanyDetailsClient from "./CompanyDetailsClient";
import CompanyBankClient from "./CompanyBankClient";
import Link from "next/link";
import { notFound } from "next/navigation";

export default async function CompanyDetailsPage({ params }: { params: Promise<{ companyId: string }> }) {
  const resolvedParams = await params;
  const company = await prisma.company.findUnique({
    where: { id: resolvedParams.companyId },
    include: {
      orderBookers: {
        orderBy: { createdAt: "desc" }
      },
      bankAccounts: {
        where: { isAssetFinancing: false },
        orderBy: { createdAt: "desc" }
      },
      inUseCashLedger: true
    }
  });

  if (!company) {
    notFound();
  }



  const modules = [
    {
      title: "Bank Ledger",
      desc: "Account Transactions & Audits",
      icon: "🏦",
      href: `/companies/${company.id}/bank-ledger`,
      iconBg: "bg-blue-50 text-blue-600 border-blue-100 group-hover:bg-blue-500/20 group-hover:border-blue-400/30 group-hover:text-blue-300"
    },
    {
      title: "Company Expenses",
      desc: "P&L & ROI Breakdown",
      icon: "📉",
      href: `/company-expenses?companyId=${company.id}`,
      iconBg: "bg-slate-100 text-slate-700 border-slate-200 group-hover:bg-slate-500/20 group-hover:border-slate-400/30 group-hover:text-slate-300"
    },
    {
      title: "Booker Salaries",
      desc: "Payroll & KG Incentives",
      icon: "💼",
      href: `/companies/${company.id}/booker-salaries`,
      iconBg: "bg-emerald-50 text-emerald-600 border-emerald-100 group-hover:bg-emerald-500/20 group-hover:border-emerald-400/30 group-hover:text-emerald-300"
    },
    {
      title: "Budget Cash",
      desc: "Petty Cash & Flow",
      icon: "💰",
      href: `/companies/${company.id}/budget-cash`,
      iconBg: "bg-amber-50 text-amber-600 border-amber-100 group-hover:bg-amber-500/20 group-hover:border-amber-400/30 group-hover:text-amber-300"
    },
    {
      title: "Bulk Settlement",
      desc: "Batch Invoice Reconciling",
      icon: "📝",
      href: `/companies/${company.id}/bulk-settlement`,
      iconBg: "bg-green-50 text-green-600 border-green-100 group-hover:bg-green-500/20 group-hover:border-green-400/30 group-hover:text-green-300"
    },
    {
      title: "Supplier Ledger",
      desc: "Principal Vendor Accounts",
      icon: "🏭",
      href: `/companies/${company.id}/supplier-ledger`,
      iconBg: "bg-purple-50 text-purple-600 border-purple-100 group-hover:bg-purple-500/20 group-hover:border-purple-400/30 group-hover:text-purple-300"
    },
    {
      title: "Product Sales",
      desc: "SKU Sales & Revenue",
      icon: "📦",
      href: `/companies/${company.id}/product-sales`,
      iconBg: "bg-teal-50 text-teal-600 border-teal-100 group-hover:bg-teal-500/20 group-hover:border-teal-400/30 group-hover:text-teal-300"
    },
    {
      title: "Inventory Stock",
      desc: "Quantities & Valuation",
      icon: "📋",
      href: `/companies/${company.id}/inventory`,
      iconBg: "bg-cyan-50 text-cyan-600 border-cyan-100 group-hover:bg-cyan-500/20 group-hover:border-cyan-400/30 group-hover:text-cyan-300"
    },
    {
      title: "Expired Claims",
      desc: "Returns & Damage Recovery",
      icon: "♻️",
      href: `/companies/${company.id}/claims`,
      iconBg: "bg-rose-50 text-rose-600 border-rose-100 group-hover:bg-rose-500/20 group-hover:border-rose-400/30 group-hover:text-rose-300"
    },
    {
      title: "Credit Report",
      desc: "Limits & Utilization",
      icon: "📊",
      href: `/companies/${company.id}/credit-report`,
      iconBg: "bg-orange-50 text-orange-600 border-orange-100 group-hover:bg-orange-500/20 group-hover:border-orange-400/30 group-hover:text-orange-300"
    }
  ];

  return (
    <div className="space-y-8 pb-12">
      {/* Executive Header */}
      <div className="border-b border-slate-200/80 pb-6">
        <Link href="/companies" className="text-xs font-bold text-slate-400 hover:text-slate-800 uppercase tracking-wider mb-3 inline-flex items-center gap-1.5 transition-colors">
          <span>&larr;</span> Back to Directory
        </Link>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white flex items-center justify-center font-black text-2xl shadow-md border border-slate-700/50">
              {company.code.slice(0, 2)}
            </div>
            <div>
              <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>{company.name}</span>
                <span className="text-sm font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 uppercase tracking-wide">Division</span>
              </h1>
              <div className="text-xs font-semibold text-slate-500 mt-1 flex items-center gap-3 flex-wrap">
                <span className="flex items-center gap-1.5">
                  <span className="text-slate-400">Code:</span>
                  <strong className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200/80">{company.code}</strong>
                </span>
                <span className="text-slate-300">•</span>
                <span className="flex items-center gap-1.5">
                  <span className="text-slate-400">Contact:</span>
                  <strong className="text-slate-700">{company.contact || "N/A"}</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Division Operations Hub Grid */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
            <span>⚡ Division Operations Hub</span>
          </h2>
          <span className="text-[11px] font-semibold text-slate-400">10 Active Modules</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
          {modules.map((mod) => (
            <Link
              key={mod.title}
              href={mod.href}
              className="group bg-white hover:bg-slate-900 border border-slate-200/80 hover:border-slate-800 rounded-2xl p-4 flex flex-col justify-between shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-200"
            >
              <div className="flex items-start justify-between gap-2">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center text-lg transition-colors ${mod.iconBg}`}>
                  {mod.icon}
                </div>
                <span className="text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all text-xs font-bold mt-1">
                  &rarr;
                </span>
              </div>
              <div className="mt-4">
                <h3 className="text-sm font-black text-slate-800 group-hover:text-white tracking-tight transition-colors">
                  {mod.title}
                </h3>
                <p className="text-[11px] font-medium text-slate-400 group-hover:text-slate-300 line-clamp-1 mt-0.5 transition-colors">
                  {mod.desc}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>


      <div className="space-y-12">
        <CompanyDetailsClient companyId={company.id} bookers={company.orderBookers} />
        <CompanyBankClient companyId={company.id} bankAccounts={company.bankAccounts} />
      </div>
    </div>
  );
}
