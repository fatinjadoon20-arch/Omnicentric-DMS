"use client";

import { useState } from "react";
import Link from "next/link";
import { getSheetsByDateRange } from "./actions";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

interface BankAccount {
  id: string;
  name: string;
}

interface BankTransaction {
  id: string;
  amount: number;
  bankAccount: BankAccount;
}

interface Company {
  id: string;
  name: string;
}

interface OrderBooker {
  id: string;
  name: string;
  company: Company;
}

interface DailySheet {
  id: string;
  date: string;
  createdAt: string;
  totalCash: number;
  previousAmount?: number | null;
  inUseAmount: number;
  inUseName?: string | null;
  orderBooker: OrderBooker;
  transactions: BankTransaction[];
  cashBreakdown?: {
    note5000: number;
    note1000: number;
    note500: number;
    note100: number;
    note50: number;
    note20: number;
    note10: number;
  } | null;
}

export default function TransactionsClient({ 
  initialSheets 
}: { 
  initialSheets: DailySheet[] 
}) {
  const [sheets, setSheets] = useState<DailySheet[]>(initialSheets);
  const [startDate, setStartDate] = useState(
    new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [endDate, setEndDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleFilter = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const result = await getSheetsByDateRange(startDate, endDate);
    if (result.error) {
      setError(result.error);
    } else if (result.sheets) {
      setSheets(result.sheets);
    }
    setLoading(false);
  };

  const handleDownloadPDF = () => {
    try {
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      // Letterhead styling
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(18);
      doc.setTextColor(15, 23, 42); // slate-900
      doc.text("OMNICENTRIC DMS", 14, 20);

      doc.setFont("Helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text("Global Financial Log Statement", 14, 25);

      // Duration details
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105); // slate-600
      doc.text(`Duration: ${startDate} to ${endDate}`, 14, 32);

      // Stats
      doc.setFont("Helvetica", "normal");
      doc.setFontSize(8.5);
      doc.text(`Exported: ${new Date().toISOString().replace("T", " ").slice(0, 16)}`, 140, 20);
      
      const totalCashSum = sheets.reduce((sum, s) => sum + s.totalCash, 0);
      doc.text(`Total Sheets: ${sheets.length}`, 140, 25);
      
      doc.setFont("Helvetica", "bold");
      doc.text(`Aggregate Cash: ${totalCashSum.toLocaleString(undefined, { minimumFractionDigits: 2 })} RS`, 140, 30);

      // Header divider line
      doc.setDrawColor(226, 232, 240); // slate-200
      doc.line(14, 35, 196, 35);

      // Generate AutoTable
      autoTable(doc, {
        startY: 40,
        head: [["Date & Time", "Division / Company", "Van / Booker", "Total Collection", "Bank Deposits Split"]],
        body: sheets.map((sheet) => [
          new Date(sheet.date).toISOString().slice(0, 10) + "\n" + new Date(sheet.createdAt).toISOString().replace("T", " ").slice(11, 16),
          sheet.orderBooker.company.name,
          sheet.orderBooker.name,
          sheet.previousAmount && sheet.previousAmount > 0 
            ? `${sheet.totalCash.toFixed(2)} RS\n(Prev: +${sheet.previousAmount.toFixed(2)} RS)`
            : `${sheet.totalCash.toFixed(2)} RS`,
          sheet.transactions && sheet.transactions.length > 0
            ? sheet.transactions.map((d) => `${d.bankAccount.name}: ${d.amount.toFixed(2)} RS`).join("\n")
            : "None"
        ]),
        theme: "striped",
        headStyles: {
          fillColor: [15, 23, 42], // slate-900
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 9,
        },
        bodyStyles: {
          fontSize: 8.5,
          textColor: [51, 65, 85], // slate-700
        },
        columnStyles: {
          0: { cellWidth: 35 },
          1: { cellWidth: 40 },
          2: { cellWidth: 35 },
          3: { cellWidth: 35, halign: "right" },
          4: { cellWidth: 40 },
        },
        styles: {
          valign: "middle",
          overflow: "linebreak",
        },
      });

      doc.save(`global-financial-log_${startDate}_to_${endDate}.pdf`);
    } catch (err) {
      console.error(err);
      alert("An error occurred while generating the PDF.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold mb-2">Global Financial Log</h1>
          <p className="text-gray-600 text-sm">A macro view of daily cash settlements and bank splits.</p>
        </div>
        
        {/* PDF Download Button */}
        <button 
          onClick={handleDownloadPDF}
          disabled={sheets.length === 0}
          id="btn-download-pdf"
          className="bg-green-600 hover:bg-green-700 text-white font-bold text-sm px-4 py-2.5 rounded-lg flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Download PDF
        </button>
      </div>

      {/* Custom Duration Date Filters Card */}
      <div className="card bg-white border border-slate-200 shadow-sm">
        <h2 className="text-md font-bold mb-4 text-slate-800 uppercase tracking-wider text-xs">Filter Log Duration</h2>
        
        {error && <div className="bg-red-50 text-red-600 p-3 rounded mb-4 text-sm font-medium">{error}</div>}
        
        <form onSubmit={handleFilter} className="flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1 w-full">
            <label className="block text-xs font-bold mb-1 text-slate-600 uppercase tracking-wide">Start Date</label>
            <input 
              type="date" 
              value={startDate} 
              onChange={(e) => setStartDate(e.target.value)} 
              required 
              id="filter-start-date"
              className="input-field py-2 text-sm"
            />
          </div>
          <div className="flex-1 w-full">
            <label className="block text-xs font-bold mb-1 text-slate-600 uppercase tracking-wide">End Date</label>
            <input 
              type="date" 
              value={endDate} 
              onChange={(e) => setEndDate(e.target.value)} 
              required 
              id="filter-end-date"
              className="input-field py-2 text-sm"
            />
          </div>
          <button 
            type="submit" 
            disabled={loading}
            id="btn-apply-filter"
            className="btn-primary py-2.5 px-6 font-bold text-sm tracking-wide uppercase bg-slate-900 hover:bg-slate-800 transition-colors w-full md:w-auto cursor-pointer"
          >
            {loading ? "Filtering..." : "Filter"}
          </button>
        </form>
      </div>

      {/* Logs Table Card */}
      <div className="card !p-0 overflow-hidden shadow-sm border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-4 bg-slate-50/50 flex justify-between items-center">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Settlement Records</span>
          <span className="text-xs font-bold bg-slate-100 border px-2 py-0.5 rounded text-slate-600 font-mono">
            {sheets.length} found
          </span>
        </div>
        
        <div className="overflow-x-auto">
          <table className="table-container w-full">
            <thead>
              <tr>
                <th>Created At</th>
                <th>Division</th>
                <th>Van / Booker</th>
                <th className="text-right">Total Cash</th>
                <th>Physical Cash</th>
                <th>In Use</th>
                <th>Bank Deposits</th>
              </tr>
            </thead>
            <tbody>
              {sheets.map((sheet) => (
                <tr key={sheet.id} className="hover:bg-slate-50/40 transition-colors">
                  <td className="text-sm text-gray-500">
                    <div className="font-medium text-slate-700">
                      {new Date(sheet.date).toISOString().slice(0, 10)}
                    </div>
                    <div className="text-[10px] text-gray-400 font-mono mt-0.5">
                      Ref: {new Date(sheet.createdAt).toISOString().replace("T", " ").slice(0, 16)}
                    </div>
                  </td>
                  <td className="font-bold text-gray-700">{sheet.orderBooker.company.name}</td>
                  <td className="font-medium">{sheet.orderBooker.name}</td>
                  <td className="text-right whitespace-nowrap">
                    <div className="font-bold text-slate-800">{sheet.totalCash.toFixed(2)} RS</div>
                    {sheet.previousAmount && sheet.previousAmount > 0 ? (
                      <div className="text-[10px] text-yellow-600 font-bold">Prev: +{sheet.previousAmount.toFixed(2)} RS</div>
                    ) : null}
                  </td>
                  <td className="text-xs text-gray-600 align-top">
                    {sheet.cashBreakdown ? (
                      <div className="bg-green-50 p-1.5 rounded border border-green-200 inline-block min-w-[120px]">
                        <div className="font-bold mb-1 border-b border-green-200 pb-0.5 text-green-800 text-[10px] uppercase">Notes</div>
                        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[9px] font-mono text-green-900">
                          {sheet.cashBreakdown.note5000 > 0 && <div>5000x: {sheet.cashBreakdown.note5000}</div>}
                          {sheet.cashBreakdown.note1000 > 0 && <div>1000x: {sheet.cashBreakdown.note1000}</div>}
                          {sheet.cashBreakdown.note500 > 0 && <div>500x: {sheet.cashBreakdown.note500}</div>}
                          {sheet.cashBreakdown.note100 > 0 && <div>100x: {sheet.cashBreakdown.note100}</div>}
                          {sheet.cashBreakdown.note50 > 0 && <div>50x: {sheet.cashBreakdown.note50}</div>}
                          {sheet.cashBreakdown.note20 > 0 && <div>20x: {sheet.cashBreakdown.note20}</div>}
                          {sheet.cashBreakdown.note10 > 0 && <div>10x: {sheet.cashBreakdown.note10}</div>}
                        </div>
                      </div>
                    ) : (
                      <span className="text-gray-400 italic">No Breakdown</span>
                    )}
                  </td>
                  <td className="text-xs text-gray-600 align-top">
                    {sheet.inUseAmount > 0 ? (
                      <div className="bg-orange-50 p-1.5 rounded border border-orange-200 inline-block min-w-[100px]">
                        <div className="font-bold border-b border-orange-200 pb-0.5 text-orange-800 text-[10px] uppercase mb-1">Taken</div>
                        <div className="font-mono font-bold text-orange-900 text-sm mb-0.5">{sheet.inUseAmount} RS</div>
                        {sheet.inUseName ? (
                          <div className="text-[10px] font-medium text-orange-700">By: {sheet.inUseName}</div>
                        ) : (
                          <div className="text-[10px] font-medium text-orange-400 italic">No name provided</div>
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-400 italic">None</span>
                    )}
                  </td>
                  <td className="text-xs text-gray-600 align-top">
                    {sheet.transactions && sheet.transactions.length > 0 ? (
                      sheet.transactions.map((d) => (
                        <div key={d.id} className="my-0.5">
                          <Link 
                            href={`/banks/${d.bankAccount.id}`} 
                            className="font-semibold text-blue-600 hover:underline"
                          >
                            {d.bankAccount.name}
                          </Link>
                          : <span className="font-mono text-slate-700">{d.amount.toFixed(2)} RS</span>
                        </div>
                      ))
                    ) : (
                      <span className="text-gray-400 italic">None</span>
                    )}
                  </td>
                </tr>
              ))}
              
              {sheets.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-gray-500 py-12 italic bg-slate-50/20">
                    No daily settlement sheets recorded in this duration.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
