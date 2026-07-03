"use client";

import Link from "next/link";
import { exportToPDF } from "@/lib/pdfExport";

type BankAccount = {
  id: string;
  name: string;
  balance: number;
};

type Company = {
  id: string;
  name: string;
  budget: number;
  bankAccounts: BankAccount[];
};

export default function DailyReportClient({
  companies,
  reserveEbBalance = 0
}: {
  companies: Company[];
  reserveEbBalance?: number;
}) {

  // Totals for the footer
  const totalBudgetCash = companies.reduce((sum, c) => sum + c.budget, 0);
  const totalBankBalanceAll = companies.reduce((sum, c) => {
    return sum + c.bankAccounts.reduce((bankSum, b) => bankSum + b.balance, 0);
  }, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href="/" className="text-sm font-medium text-slate-500 hover:underline mb-2 inline-block">
          &larr; Back to Dashboard
        </Link>
        <div className="flex items-center gap-3 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-4xl">📅</span>
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Central Daily Report</h1>
            <p className="text-slate-500 font-medium">Overview of Company Budget Cash and Bank Balances</p>
          </div>
        </div>

        <button
          onClick={() => {
            const bodyData: string[][] = [];
            let totalBudget = 0;
            let totalBanks = 0;
            companies.forEach(company => {
              const companyBankTotal = company.bankAccounts.reduce((sum, b) => sum + b.balance, 0);
              totalBudget += company.budget;
              totalBanks += companyBankTotal;
              const banksStr = company.bankAccounts.map(b => `${b.name}: ${b.balance.toLocaleString()} RS`).join("\n") || "None";
              bodyData.push([
                company.name,
                `${company.budget.toLocaleString()} RS`,
                banksStr,
                `${companyBankTotal.toLocaleString()} RS`
              ]);
            });
            exportToPDF({
              title: "Central Daily Financial Report",
              subtitle: `Generated on ${new Date().toISOString().slice(0, 10)}`,
              filename: `daily_report_${new Date().toISOString().slice(0, 10)}.pdf`,
              head: [["Company Name", "Budget Cash", "Bank Accounts Split", "Total Bank Balance"]],
              body: bodyData,
              foot: [["SYSTEM TOTAL", `${totalBudget.toLocaleString()} RS`, "-", `${totalBanks.toLocaleString()} RS`]],
              stats: [
                { label: "Aggregate Budget Cash", value: `${totalBudget.toLocaleString()} RS` },
                { label: "Aggregate Bank Balance", value: `${totalBanks.toLocaleString()} RS` },
                { label: "Total Combined System Liquid", value: `${(totalBudget + totalBanks).toLocaleString()} RS` }
              ]
            });
          }}
          className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white px-5 py-3 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer"
        >
          <span>📄</span> Export PDF Report
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100">
                <th className="p-4 font-bold tracking-wider uppercase text-sm border-b-2 border-r border-slate-300 w-1/4">Company</th>
                <th className="p-4 font-bold tracking-wider uppercase text-sm border-b-2 border-r border-slate-300 text-center bg-yellow-200 text-yellow-950 w-1/4">Budget Cash</th>
                <th className="p-4 font-bold tracking-wider uppercase text-sm border-b-2 border-r border-slate-300 w-1/4 bg-green-200 text-green-950">Bank</th>
                <th className="p-4 font-bold tracking-wider uppercase text-sm border-b-2 border-r border-slate-300 text-center bg-blue-200 text-blue-950 w-1/6">Bank Balance</th>
                <th className="p-4 font-bold tracking-wider uppercase text-sm border-b-2 border-slate-300 text-center bg-cyan-200 text-cyan-950 w-1/6">Total Bank Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300 text-lg border-b border-slate-300">
              {companies.map((company) => {
                const totalCompanyBanks = company.bankAccounts.reduce((sum, b) => sum + b.balance, 0);
                const numBanks = Math.max(1, company.bankAccounts.length);
                
                return (
                  <tr key={company.id} className="hover:bg-slate-50">
                    <td className="p-4 font-bold text-slate-800 border-r border-slate-300 uppercase whitespace-nowrap bg-white">
                      CASH {company.name}
                    </td>
                    <td className={`p-4 font-bold font-mono text-center border-r border-slate-300 ${company.budget < 0 ? "text-red-600 bg-red-50" : "bg-yellow-50"}`}>
                      {company.budget.toLocaleString()}
                    </td>
                    <td className="p-0 border-r border-slate-300 bg-green-50 align-top">
                      {company.bankAccounts.length > 0 ? (
                        <div className="flex flex-col h-full">
                          {company.bankAccounts.map((bank, idx) => (
                            <div key={bank.id} className={`p-4 font-bold text-sm uppercase ${idx !== company.bankAccounts.length - 1 ? 'border-b border-green-200' : ''}`}>
                              {bank.name}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-4 text-sm text-slate-400 italic">No banks linked</div>
                      )}
                    </td>
                    <td className="p-0 border-r border-slate-300 bg-blue-50 align-top">
                      {company.bankAccounts.length > 0 ? (
                        <div className="flex flex-col h-full">
                          {company.bankAccounts.map((bank, idx) => (
                            <div key={bank.id} className={`p-4 font-bold font-mono text-center ${idx !== company.bankAccounts.length - 1 ? 'border-b border-blue-200' : ''}`}>
                              {bank.balance.toLocaleString()}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-4 text-center text-slate-400">-</div>
                      )}
                    </td>
                    <td className="p-4 font-black font-mono text-center bg-cyan-50 text-cyan-900">
                      {totalCompanyBanks.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="text-2xl">
              <tr className="border-t-4 border-slate-800">
                <td className="p-4 font-black uppercase text-center border-r border-slate-300 bg-slate-100 text-lg">Total Companies</td>
                <td className="p-4 font-black font-mono text-center border-r border-slate-300 bg-yellow-200 text-yellow-900 text-xl">
                  {totalBudgetCash.toLocaleString()}
                </td>
                <td className="p-4 border-r border-slate-300 bg-green-100"></td>
                <td className="p-4 border-r border-slate-300 bg-blue-100"></td>
                <td className="p-4 font-black font-mono text-center bg-cyan-200 text-cyan-900 text-xl">
                  {totalBankBalanceAll.toLocaleString()}
                </td>
              </tr>
              <tr className="border-t-2 border-slate-300">
                <td className="p-4 font-black uppercase text-center border-r border-slate-300 bg-purple-100 text-purple-900 text-lg">Reserved EB</td>
                <td className="p-4 font-black font-mono text-center border-r border-slate-300 bg-purple-200 text-purple-950 text-xl">
                  {reserveEbBalance.toLocaleString()}
                </td>
                <td className="p-4 border-r border-slate-300 bg-slate-50" colSpan={3}>
                  <div className="text-center text-sm text-slate-500 italic">Physical reserve cash</div>
                </td>
              </tr>
              <tr className="border-t-4 border-slate-900 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
                <td className="p-4 font-black uppercase text-center border-r border-slate-300 bg-slate-800 text-white text-2xl">Grand Total</td>
                <td className="p-4 font-black font-mono text-center border-r border-slate-300 bg-yellow-400 text-yellow-950 text-3xl">
                  {(totalBudgetCash + reserveEbBalance).toLocaleString()}
                </td>
                <td className="p-4 border-r border-slate-300 bg-green-200"></td>
                <td className="p-4 border-r border-slate-300 bg-blue-200"></td>
                <td className="p-4 font-black font-mono text-center bg-cyan-300 text-cyan-950 text-3xl">
                  {totalBankBalanceAll.toLocaleString()}
                </td>
              </tr>
              <tr className="border-t-4 border-slate-900">
                <td className="p-4 font-black uppercase text-center border-r border-slate-300 bg-slate-900 text-white text-xl">Difference</td>
                <td colSpan={4} className={`p-4 font-black font-mono text-center text-3xl ${(totalBudgetCash + reserveEbBalance) - totalBankBalanceAll >= 0 ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'}`}>
                  {((totalBudgetCash + reserveEbBalance) - totalBankBalanceAll).toLocaleString()}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
