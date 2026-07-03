"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { getCentralCompanyReport } from "@/app/company-expenses/actions";
import { exportToPDF } from "@/lib/pdfExport";

type CompanyReportItem = {
  companyId: string;
  companyName: string;
  companyCode: string;
  tradeVal: number;
  invoiceVal: number;
  marginAmount: number;
  marginRate: number;
  passOnVal: number;
  investmentVal: number;
  netSupport: number;
  positiveSupport: number;
  supportDeductions: number;
  totalMargin: number;
  totalExpense: number;
  netSavings: number;
  roiPercent: number;
};

type CentralTotals = {
  investmentVal: number;
  netSavings: number;
  tradeVal: number;
  invoiceVal: number;
  marginAmount: number;
  totalExpense: number;
  totalMargin: number;
  overallRoiPercent: number;
  avgMarginRate: number;
};

export default function CentralRoiReportClient() {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const [monthStr, setMonthStr] = useState(currentMonth);
  const [reportData, setReportData] = useState<CompanyReportItem[]>([]);
  const [totals, setTotals] = useState<CentralTotals | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getCentralCompanyReport(monthStr);
      if ('error' in res && res.error) {
        setError(res.error);
      } else {
        if (res.companies) setReportData(res.companies);
        if (res.totals) setTotals(res.totals);
      }
    } catch (e: any) {
      setError(e.message || "Failed to load report");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchReport();
  }, [monthStr]);

  const handleExportPDF = () => {
    exportToPDF({
      title: `Executive Multi-Company Financial Summary (${monthStr})`,
      filename: `central_roi_report_${monthStr}.pdf`,
      head: [["Company", "Invoice Val", "Margin Amt", "Margin %", "Support", "Investment", "Net Profit", "ROI %"]],
      body: reportData.map(item => [
        `${item.companyCode} - ${item.companyName}`,
        Math.round(item.invoiceVal).toLocaleString(),
        Math.round(item.marginAmount).toLocaleString(),
        `${item.marginRate.toFixed(2)}%`,
        Math.round(item.netSupport).toLocaleString(),
        `${Math.round(item.investmentVal).toLocaleString()} RS`,
        `${Math.round(item.netSavings).toLocaleString()} RS`,
        `${item.roiPercent.toFixed(2)}%`
      ]),
      foot: totals ? [[
        "SYSTEM TOTAL",
        Math.round(totals.invoiceVal).toLocaleString(),
        Math.round(totals.marginAmount).toLocaleString(),
        `${totals.avgMarginRate.toFixed(2)}%`,
        "-",
        `${Math.round(totals.investmentVal).toLocaleString()} RS`,
        `${Math.round(totals.netSavings).toLocaleString()} RS`,
        `${totals.overallRoiPercent.toFixed(2)}%`
      ]] : undefined,
      stats: totals ? [
        { label: "Total Investment", value: `Rs. ${Math.round(totals.investmentVal).toLocaleString()}` },
        { label: "Net System Profit", value: `Rs. ${Math.round(totals.netSavings).toLocaleString()}` },
        { label: "System ROI Total", value: `${totals.overallRoiPercent.toFixed(2)}%` }
      ] : []
    });
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-6">
      {/* Header & Month Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
            <span>📈</span> Executive Multi-Company Financial Summary
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Centralized comparative report of total investment, margin percentage, and ROI across all companies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-xl border border-slate-200 shadow-inner">
            <label className="text-xs font-black uppercase tracking-wider text-slate-600">Report Month:</label>
            <input
              type="month"
              value={monthStr}
              onChange={e => setMonthStr(e.target.value)}
              className="p-1.5 border border-slate-300 rounded-lg font-bold text-sm bg-white outline-none shadow-sm focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <button
            onClick={handleExportPDF}
            disabled={reportData.length === 0}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white px-4 py-3 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm transition-all disabled:opacity-50 cursor-pointer"
          >
            <span>📄</span> Export PDF
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-indigo-600 to-blue-700 text-white p-5 rounded-2xl shadow-md flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-200">Total Investment</span>
            <span className="text-xl">💼</span>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-black font-mono">
              Rs. {totals ? Math.round(totals.investmentVal).toLocaleString() : "0"}
            </div>
            <div className="text-[11px] text-indigo-100 font-medium mt-1">Combined capital across all companies</div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-rose-500 to-pink-600 text-white p-5 rounded-2xl shadow-md flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-xs font-extrabold uppercase tracking-widest text-rose-100">Average Margin Rate</span>
            <span className="text-xl">🏷️</span>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-black font-mono">
              {totals ? totals.avgMarginRate.toFixed(2) : "0.00"}%
            </div>
            <div className="text-[11px] text-rose-100 font-medium mt-1">Weighted average margin percentage</div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-5 rounded-2xl shadow-md flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-100">Net System Profit / Saving</span>
            <span className="text-xl">💰</span>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-black font-mono">
              Rs. {totals ? Math.round(totals.netSavings).toLocaleString() : "0"}
            </div>
            <div className="text-[11px] text-emerald-100 font-medium mt-1">Combined net profit for {monthStr}</div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white p-5 rounded-2xl shadow-md border border-slate-700 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-xs font-extrabold uppercase tracking-widest text-amber-400">System ROI Total</span>
            <span className="text-xl">🚀</span>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-black font-mono text-amber-300">
              {totals ? totals.overallRoiPercent.toFixed(2) : "0.00"}%
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-1">Overall return on investment ratio</div>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-xl font-bold text-sm flex items-center gap-2">
          <span>⚠️</span> Report Error: {error}
        </div>
      )}

      {/* Main Comparative Report Table */}
      <div className="rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        {loading ? (
          <div className="py-16 text-center font-bold text-slate-400">Calculating central company financial report...</div>
        ) : reportData.length === 0 ? (
          <div className="py-12 text-center text-slate-500 font-medium">No company records registered.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-900 text-white text-[11px] font-black uppercase tracking-wider">
                  <th className="p-4">Company</th>
                  <th className="p-4 text-right">Invoice Value</th>
                  <th className="p-4 text-right">Margin Amount</th>
                  <th className="p-4 text-center">Margin %</th>
                  <th className="p-4 text-right">Company Support</th>
                  <th className="p-4 text-right">Total Investment</th>
                  <th className="p-4 text-right">Net Profit / Saving</th>
                  <th className="p-4 text-center">ROI Total %</th>
                  <th className="p-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-medium">
                {reportData.map(item => {
                  const isPositiveProfit = item.netSavings >= 0;
                  return (
                    <tr key={item.companyId} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4 font-bold text-slate-900">
                        <div className="flex items-center gap-2">
                          <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-xs font-mono font-black border border-slate-200">
                            {item.companyCode}
                          </span>
                          <span>{item.companyName}</span>
                        </div>
                      </td>
                      <td className="p-4 text-right font-mono font-bold text-slate-700">
                        {Math.round(item.invoiceVal).toLocaleString()}
                      </td>
                      <td className="p-4 text-right font-mono font-bold text-slate-800">
                        {Math.round(item.marginAmount).toLocaleString()}
                      </td>
                      <td className="p-4 text-center">
                        <span className="inline-block bg-rose-50 text-rose-800 border border-rose-200 px-2.5 py-0.5 rounded-full text-xs font-black font-mono">
                          {item.marginRate.toFixed(2)}%
                        </span>
                      </td>
                      <td className="p-4 text-right font-mono font-bold text-emerald-700">
                        {item.netSupport >= 0 ? `+${Math.round(item.netSupport).toLocaleString()}` : Math.round(item.netSupport).toLocaleString()}
                      </td>
                      <td className="p-4 text-right font-mono font-black text-indigo-900 bg-indigo-50/50">
                        {Math.round(item.investmentVal).toLocaleString()} RS
                      </td>
                      <td className={`p-4 text-right font-mono font-black text-base ${isPositiveProfit ? 'text-emerald-700 bg-emerald-50/30' : 'text-rose-600 bg-rose-50/30'}`}>
                        {Math.round(item.netSavings).toLocaleString()} RS
                      </td>
                      <td className="p-4 text-center">
                        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black font-mono uppercase border shadow-sm ${
                          item.roiPercent >= 0 
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-emerald-400' 
                            : 'bg-gradient-to-r from-rose-500 to-red-600 text-white border-red-400'
                        }`}>
                          {item.roiPercent.toFixed(2)}%
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <Link
                          href={`/company-expenses?companyId=${item.companyId}`}
                          className="bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-colors shadow-sm inline-flex items-center gap-1"
                        >
                          Sheet &rarr;
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {totals && (
                <tfoot className="bg-slate-100 border-t-2 border-slate-300 font-extrabold text-sm">
                  <tr>
                    <td className="p-4 font-black uppercase text-slate-800">System Total</td>
                    <td className="p-4 text-right font-mono">{Math.round(totals.invoiceVal).toLocaleString()}</td>
                    <td className="p-4 text-right font-mono">{Math.round(totals.marginAmount).toLocaleString()}</td>
                    <td className="p-4 text-center font-mono text-rose-900">{totals.avgMarginRate.toFixed(2)}%</td>
                    <td className="p-4 text-right font-mono text-emerald-900">-</td>
                    <td className="p-4 text-right font-mono text-indigo-950 bg-indigo-100/60 font-black text-base">{Math.round(totals.investmentVal).toLocaleString()} RS</td>
                    <td className="p-4 text-right font-mono text-emerald-950 bg-emerald-100/60 font-black text-base">{Math.round(totals.netSavings).toLocaleString()} RS</td>
                    <td className="p-4 text-center font-mono text-amber-900 bg-amber-100/60 font-black text-base">{totals.overallRoiPercent.toFixed(2)}%</td>
                    <td className="p-4"></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
