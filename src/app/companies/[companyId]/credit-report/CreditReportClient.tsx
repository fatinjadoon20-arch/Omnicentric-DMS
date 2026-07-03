"use client";

import { useState } from "react";
import Link from "next/link";
import { updateCreditLimit } from "./actions";
import { exportToPDF } from "@/lib/pdfExport";

type OrderBooker = {
  id: string;
  name: string;
  creditBalance: number;
  creditLimit: number;
};

export default function CreditReportClient({
  companyId,
  companyName,
  orderBookers,
}: {
  companyId: string;
  companyName: string;
  orderBookers: OrderBooker[];
}) {
  const [loadingId, setLoadingId] = useState<string | null>(null);

  // Totals
  const totalCredit = orderBookers.reduce((sum, b) => sum + b.creditBalance, 0);
  const totalLimit = orderBookers.reduce((sum, b) => sum + b.creditLimit, 0);
  const totalDifference = totalCredit - totalLimit;
  const totalPercentage = totalLimit > 0 ? Math.round((totalCredit / totalLimit) * 100) : 0;

  async function handleLimitChange(bookerId: string, newLimit: string) {
    const limitNum = parseFloat(newLimit);
    if (isNaN(limitNum)) return;
    
    setLoadingId(bookerId);
    await updateCreditLimit(companyId, bookerId, limitNum);
    setLoadingId(null);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href={`/companies/${companyId}`} className="text-sm font-medium text-slate-500 hover:underline mb-2 inline-block">
          &larr; Back to {companyName}
        </Link>
        <div className="flex items-center gap-3 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-4xl">📊</span>
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Credit Report</h1>
            <p className="text-slate-500 font-medium">Review and manage credit limits for all Order Bookers</p>
          </div>
          <div className="ml-auto">
            <button
              onClick={() => {
                let totBal = 0;
                let totLim = 0;
                const bodyRows = orderBookers.map(b => {
                  totBal += b.creditBalance;
                  totLim += b.creditLimit;
                  const diff = b.creditBalance - b.creditLimit;
                  const pct = b.creditLimit > 0 ? Math.round((b.creditBalance / b.creditLimit) * 100) : 0;
                  return [
                    b.name.toUpperCase(),
                    `${b.creditBalance.toLocaleString()} RS`,
                    `${b.creditLimit.toLocaleString()} RS`,
                    `${diff.toLocaleString()} RS`,
                    `${pct}%`
                  ];
                });
                exportToPDF({
                  title: `${companyName} Credit Aging & Limit Report`,
                  filename: `credit_report_${companyName}_${new Date().toISOString().slice(0, 10)}.pdf`,
                  head: [["Order Booker", "Credit Balance", "Credit Limit", "Difference", "Utilization %"]],
                  body: bodyRows,
                  foot: [["TOTAL", `${totBal.toLocaleString()} RS`, `${totLim.toLocaleString()} RS`, `${(totBal - totLim).toLocaleString()} RS`, `${totLim > 0 ? Math.round((totBal/totLim)*100) : 0}%`]],
                  stats: [
                    { label: "Total Credit Balance", value: `${totBal.toLocaleString()} RS` },
                    { label: "Total Credit Limit", value: `${totLim.toLocaleString()} RS` }
                  ]
                });
              }}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer"
            >
              <span>📄</span> Export PDF
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr>
                <th className="p-4 font-bold tracking-wider uppercase text-sm border-b-2 border-r border-slate-300 text-center bg-white" colSpan={1}></th>
                <th className="p-4 font-black tracking-wider uppercase text-xl border-b-2 border-r border-slate-300 text-center bg-yellow-300 text-yellow-950" colSpan={4}>CREDIT ENGRO</th>
              </tr>
              <tr className="bg-slate-100">
                <th className="p-4 font-bold tracking-wider uppercase text-sm border-r border-slate-300">Order Booker</th>
                <th className="p-4 font-bold tracking-wider uppercase text-sm border-r border-slate-300 text-center bg-cyan-300 text-cyan-950">Credit</th>
                <th className="p-4 font-bold tracking-wider uppercase text-sm border-r border-slate-300 text-center bg-green-200 text-green-950">Limit</th>
                <th className="p-4 font-bold tracking-wider uppercase text-sm border-r border-slate-300 text-center bg-pink-300 text-pink-950">Difference</th>
                <th className="p-4 font-bold tracking-wider uppercase text-sm text-center bg-slate-200 text-slate-800">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-lg border-b border-slate-300">
              {orderBookers.map((booker) => {
                const diff = booker.creditBalance - booker.creditLimit;
                const pct = booker.creditLimit > 0 ? Math.round((booker.creditBalance / booker.creditLimit) * 100) : 0;
                
                return (
                  <tr key={booker.id} className="hover:bg-slate-50">
                    <td className="p-4 font-bold text-slate-800 border-r border-slate-300 uppercase whitespace-nowrap text-center">
                      {booker.name}
                    </td>
                    <td className="p-4 font-bold font-mono text-center border-r border-slate-300">
                      {booker.creditBalance.toLocaleString()}
                    </td>
                    <td className="p-2 border-r border-slate-300 bg-slate-50 relative">
                      {loadingId === booker.id && (
                        <div className="absolute inset-0 bg-white/70 flex items-center justify-center z-10 rounded">
                          <span className="text-xs font-bold text-slate-500 animate-pulse">Saving...</span>
                        </div>
                      )}
                      <input 
                        type="number" 
                        defaultValue={booker.creditLimit}
                        onBlur={(e) => handleLimitChange(booker.id, e.target.value)}
                        placeholder="0"
                        className="w-full p-2 text-center font-bold font-mono outline-none border-2 border-slate-300 focus:border-green-500 rounded bg-white transition-colors hover:border-slate-400 shadow-inner"
                      />
                    </td>
                    <td className={`p-4 font-bold font-mono text-center border-r border-slate-300 ${diff > 0 ? "text-red-600" : ""}`}>
                      {diff.toLocaleString()}
                    </td>
                    <td className="p-4 font-black font-mono text-center border-l-4 border-slate-400">
                      {pct} %
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="text-2xl">
              <tr>
                <td className="p-4 font-black uppercase text-center border-r border-slate-300">Total</td>
                <td className="p-4 font-black font-mono text-center border-r border-slate-300 bg-yellow-200 text-yellow-950">
                  {totalCredit.toLocaleString()}
                </td>
                <td className="p-4 font-black font-mono text-center border-r border-slate-300 bg-cyan-300 text-cyan-950">
                  {totalLimit.toLocaleString()}
                </td>
                <td className="p-4 font-black font-mono text-center border-r border-slate-300 bg-pink-300 text-pink-950">
                  {totalDifference.toLocaleString()}
                </td>
                <td className="p-4 font-black font-mono text-center border-l-4 border-slate-400">
                  {totalPercentage} %
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
