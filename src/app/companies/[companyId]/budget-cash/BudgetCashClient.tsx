"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { 
  getBudgetCashLedger, 
  createManualBudgetCashTransaction, 
  deleteBudgetCashTransaction 
} from "@/app/transactions/actions";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type Booker = { id: string; name: string };
type BudgetTransaction = {
  id: string;
  date: Date;
  type: string;
  source: string;
  amount: number;
  description: string | null;
  createdAt: Date;
};

export default function BudgetCashClient({ 
  companyId, 
  companyName, 
  companyBudget,
  initialBookers 
}: { 
  companyId: string;
  companyName: string;
  companyBudget: number;
  initialBookers: Booker[];
}) {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [dateMode, setDateMode] = useState<"single" | "range">("single");
  
  const [bookers] = useState<Booker[]>(initialBookers);
  const [transactions, setTransactions] = useState<BudgetTransaction[]>([]);
  const [openingBalance, setOpeningBalance] = useState(0);
  const [loading, setLoading] = useState(false);
  
  // Manual Entry State
  const [manualName, setManualName] = useState(initialBookers[0]?.name.toUpperCase() || "EXTERNAL");
  const [customSourceName, setCustomSourceName] = useState("");
  const [manualDeposit, setManualDeposit] = useState("");
  const [manualWithdrawal, setManualWithdrawal] = useState("");

  const fetchData = async () => {
    setLoading(true);
    const res = await getBudgetCashLedger(
      companyId, 
      selectedDate,
      dateMode === "range" ? endDate : undefined
    );
    if (res.transactions) setTransactions(res.transactions as BudgetTransaction[]);
    if (typeof res.openingBalance === "number") setOpeningBalance(res.openingBalance);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [selectedDate, endDate, dateMode]);

  const handleDelete = async (txId: string) => {
    if (confirm("Are you sure you want to delete this manual adjustment?")) {
      await deleteBudgetCashTransaction(companyId, txId);
      await fetchData();
    }
  };

  const handleManualEntry = async () => {
    let sourceName = manualName.trim();

    if (manualName === "EXTERNAL") {
      if (!customSourceName.trim()) return; // Do not add transaction if custom source name is empty
      sourceName = customSourceName.trim();
    } else {
      if (!sourceName) return alert("Please select a source.");
    }
    
    const depositAmt = parseFloat(manualDeposit) || 0;
    const withdrawAmt = parseFloat(manualWithdrawal) || 0;

    if (depositAmt === 0 && withdrawAmt === 0) return; // Ignore if amounts are empty/0
    if (depositAmt > 0 && withdrawAmt > 0) return alert("Cannot be both deposit and withdrawal.");
    
    const type = withdrawAmt > 0 ? "WITHDRAWAL" : "DEPOSIT";
    const amount = withdrawAmt > 0 ? withdrawAmt : depositAmt;
    
    await createManualBudgetCashTransaction(
      companyId, 
      selectedDate, 
      type, 
      amount, 
      sourceName.toUpperCase(), 
      "MANUAL ADJUSTMENT"
    );
    
    setManualName(bookers[0]?.name.toUpperCase() || "EXTERNAL");
    setCustomSourceName("");
    setManualDeposit("");
    setManualWithdrawal("");
    await fetchData();
  };

  const generatePDF = () => {
    const doc = new jsPDF();
    
    doc.setFontSize(18);
    doc.text(`${companyName} - Budget Cash Statement`, 14, 22);
    
    doc.setFontSize(11);
    doc.setTextColor(100);
    const dateText = dateMode === "range" 
      ? `Period: ${selectedDate} to ${endDate}` 
      : `Date: ${selectedDate}`;
    doc.text(dateText, 14, 30);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 36);

    const totalDeposit = transactions.reduce((sum, tx) => sum + (tx.type === 'DEPOSIT' ? tx.amount : 0), 0);
    const totalWithdrawal = transactions.reduce((sum, tx) => sum + (tx.type === 'WITHDRAWAL' ? tx.amount : 0), 0);
    
    let currentBalance = openingBalance;
    const finalBalance = openingBalance + totalDeposit - totalWithdrawal;

    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text('Summary', 14, 46);
    
    doc.setFontSize(10);
    doc.text(`Opening Balance: ${openingBalance.toLocaleString('en-PK')} RS`, 14, 54);
    doc.text(`Total Deposit (+): ${totalDeposit.toLocaleString('en-PK')} RS`, 14, 60);
    doc.text(`Total Withdrawal (-): ${totalWithdrawal.toLocaleString('en-PK')} RS`, 14, 66);
    doc.text(`Closing Balance: ${finalBalance.toLocaleString('en-PK')} RS`, 14, 72);

    const tableData = transactions.map(tx => {
      const depositVal = tx.type === 'DEPOSIT' ? tx.amount : 0;
      const withdrawVal = tx.type === 'WITHDRAWAL' ? tx.amount : 0;
      currentBalance += depositVal - withdrawVal;
      
      const txDate = new Date(tx.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      return [
        txDate,
        `${tx.source} ${tx.description ? `\n(${tx.description})` : ''}`,
        withdrawVal > 0 ? withdrawVal.toLocaleString('en-PK') : '-',
        depositVal > 0 ? depositVal.toLocaleString('en-PK') : '-',
        currentBalance.toLocaleString('en-PK')
      ];
    });

    autoTable(doc, {
      startY: 80,
      head: [['Date', 'Source / Description', 'Withdrawal (--)', 'Deposit (+)', 'Balance']],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [41, 128, 185] },
      styles: { fontSize: 9, cellPadding: 3 },
      columnStyles: {
        2: { halign: 'right', textColor: [220, 38, 38] },
        3: { halign: 'right', textColor: [22, 163, 74] },
        4: { halign: 'right', fontStyle: 'bold' }
      }
    });

    doc.save(`${companyName.replace(/\s+/g, '_')}_Budget_Cash.pdf`);
  };

  return (
    <div className="space-y-6">
      {/* Header and Breadcrumb */}
      <div>
        <Link href={`/companies/${companyId}`} className="text-sm font-medium text-gray-500 hover:text-green-600 transition-colors mb-2 inline-block">
          &larr; Back to {companyName}
        </Link>
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <span className="text-3xl">💰</span>
              <h1 className="text-3xl font-black text-gray-900 tracking-tight">
                {companyName} Budget Cash Ledger
              </h1>
            </div>
            <p className="text-sm text-gray-500">Record of collections received in bulk settlements and manual budget adjustments.</p>
          </div>
          
          <div className="bg-yellow-50 border border-yellow-100 rounded-xl p-4 flex flex-col items-end min-w-[200px]">
            <span className="text-xs font-bold text-yellow-800 uppercase tracking-wider mb-1">Total Current Budget Cash</span>
            <span className="text-2xl font-black text-yellow-700 font-mono">
              {companyBudget.toLocaleString(undefined, { minimumFractionDigits: 2 })} RS
            </span>
          </div>
        </div>
      </div>

      {/* Date Filters Header */}
      <div className="flex flex-wrap gap-4 items-end bg-slate-50 p-4 rounded-xl border border-slate-200">
        <div className="flex flex-col">
          <label className="text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">Date filter mode</label>
          <select
            className="border p-2 rounded-lg font-bold text-slate-700 bg-white shadow-sm outline-none cursor-pointer"
            value={dateMode}
            onChange={e => setDateMode(e.target.value as "single" | "range")}
          >
            <option value="single">Single Date</option>
            <option value="range">Date Range</option>
          </select>
        </div>

        <div className="flex flex-col">
          <label className="text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
            {dateMode === "range" ? "Start Date" : "Date"}
          </label>
          <input 
            type="date" 
            className="border p-2 rounded-lg bg-white font-medium shadow-sm outline-none"
            value={selectedDate}
            onChange={e => setSelectedDate(e.target.value)}
          />
        </div>

        {dateMode === "range" && (
          <div className="flex flex-col">
            <label className="text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">End Date</label>
            <input 
              type="date" 
              className="border p-2 rounded-lg bg-white font-medium shadow-sm outline-none"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
            />
          </div>
        )}

        <div className="flex flex-col ml-auto">
          <button 
            onClick={generatePDF}
            className="bg-slate-800 hover:bg-black text-white px-4 py-2.5 rounded-lg transition-colors text-sm font-bold inline-flex items-center gap-2 shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Download PDF
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-500 bg-white border border-slate-200 rounded-xl">Loading budget statement...</div>
      ) : (
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto border border-slate-200 rounded-lg shadow-sm bg-white">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="sticky top-0 z-20">
                <th colSpan={6} className="bg-slate-800 text-white p-3 text-center border border-slate-700 font-bold text-lg tracking-wider uppercase">
                  {companyName} Budget Cash Statement
                </th>
              </tr>
              <tr className="bg-slate-100 sticky top-[44px] z-20 border-b border-slate-300 font-bold text-slate-700 text-xs">
                <th className="p-3 border text-left w-32">DATE</th>
                <th className="p-3 border text-left">SOURCE / DESCRIPTION</th>
                <th className="p-3 border text-right w-36">WITHDRAWAL (-- / Dr)</th>
                <th className="p-3 border text-right w-36">DEPOSIT (+ / Cr)</th>
                <th className="p-3 border text-right w-44 bg-yellow-50/50">BALANCE</th>
                <th className="p-3 border text-center w-32">ACTION</th>
              </tr>
            </thead>
            <tbody>
              {/* Opening Balance Row */}
              <tr className="bg-slate-50 font-bold border-b border-slate-200">
                <td className="p-3 border text-slate-500 font-mono text-xs">
                  {selectedDate}
                </td>
                <td className="p-3 border text-slate-600 uppercase tracking-wider text-[11px] font-extrabold">
                  🏦 OPENING BALANCE
                </td>
                <td className="p-3 border bg-slate-100/10"></td>
                <td className="p-3 border bg-slate-100/10"></td>
                <td className="p-3 border text-right text-slate-900 bg-yellow-50/30 font-mono">
                  {openingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })} RS
                </td>
                <td className="p-3 border"></td>
              </tr>

              {/* Transactions list */}
              {(() => {
                let currentRunningBalance = openingBalance;
                
                return transactions.map(tx => {
                  const depositVal = tx.type === 'DEPOSIT' ? tx.amount : 0;
                  const withdrawVal = tx.type === 'WITHDRAWAL' ? tx.amount : 0;
                  currentRunningBalance += depositVal - withdrawVal;
                  
                  const txDate = new Date(tx.date).toISOString().slice(0, 10);
                  const isManual = tx.description !== "DAILY SETTLEMENT - TOTAL CASH";

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50 transition-colors border-b border-slate-200">
                      <td className="p-3 border text-slate-600 font-mono text-sm">{txDate}</td>
                      <td className="p-3 border font-medium">
                        <div className="flex items-center gap-2">
                          <span className={`w-6 h-6 rounded-full font-bold flex items-center justify-center text-[10px] border ${
                            isManual
                              ? "bg-purple-50 text-purple-700 border-purple-100"
                              : "bg-blue-50 text-blue-700 border-blue-100"
                          }`}>
                            {isManual ? "M" : "V"}
                          </span>
                          <div>
                            <div className={`text-sm font-bold ${isManual ? "text-purple-700" : "text-slate-800"}`}>
                              {tx.source}
                            </div>
                            <div className="text-[9px] text-gray-400 font-mono">
                              {tx.description}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 border text-right font-bold text-red-600 bg-red-50/10 font-mono">
                        {withdrawVal > 0 ? withdrawVal.toLocaleString(undefined, { minimumFractionDigits: 2 }) : "-"}
                      </td>
                      <td className="p-3 border text-right font-bold text-green-700 bg-green-50/10 font-mono">
                        {depositVal > 0 ? depositVal.toLocaleString(undefined, { minimumFractionDigits: 2 }) : "-"}
                      </td>
                      <td className="p-3 border text-right font-bold text-slate-800 bg-yellow-50/20 font-mono">
                        {currentRunningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })} RS
                      </td>
                      <td className="p-3 border text-center">
                        {isManual && (
                          <button 
                            type="button"
                            onClick={() => handleDelete(tx.id)}
                            className="text-xs bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 px-2 py-1.5 rounded transition-colors cursor-pointer font-bold"
                            title="Delete manual entry"
                          >
                            ❌ Del
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                });
              })()}

              {/* Closing Balance Row */}
              {(() => {
                const finalBalance = transactions.reduce((sum, tx) => {
                  const change = tx.type === 'DEPOSIT' ? tx.amount : -tx.amount;
                  return sum + change;
                }, openingBalance);

                return (
                  <tr className="bg-slate-100 font-extrabold border-t-2 border-slate-300 border-b-2 border-slate-300">
                    <td className="p-3 border text-slate-500 font-mono text-xs">
                      {dateMode === "range" ? endDate : selectedDate}
                    </td>
                    <td className="p-3 border text-slate-800 uppercase tracking-wider text-[11px] font-black">
                      🏦 CLOSING BALANCE
                    </td>
                    <td className="p-3 border bg-slate-200/20"></td>
                    <td className="p-3 border bg-slate-200/20"></td>
                    <td className="p-3 border text-right text-slate-900 bg-yellow-100/50 font-mono">
                      {finalBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })} RS
                    </td>
                    <td className="p-3 border"></td>
                  </tr>
                );
              })()}

              {/* Add New Manual Row */}
              <tr className="bg-slate-50 border-t border-slate-200">
                <td className="p-3 border font-mono text-slate-400 text-sm">
                  {selectedDate}
                </td>
                <td className="p-3 border">
                  <div className="flex flex-col gap-1">
                    <select 
                      className="w-full p-2 border border-slate-300 rounded font-bold bg-white outline-none uppercase shadow-sm text-slate-700 cursor-pointer text-xs"
                      value={manualName}
                      onChange={e => setManualName(e.target.value)}
                    >
                      {bookers.map(b => (
                        <option key={b.id} value={b.name.toUpperCase()}>{b.name.toUpperCase()}</option>
                      ))}
                      <option value="EXTERNAL">EXTERNAL / OTHER...</option>
                    </select>
                    {manualName === "EXTERNAL" && (
                      <input 
                        type="text" 
                        placeholder="Source Name (e.g. CIDA)" 
                        className="w-full p-2 border border-blue-400 rounded font-bold bg-white outline-none uppercase shadow-sm text-slate-700 mt-1 placeholder:normal-case focus:ring-1 focus:ring-blue-400 text-xs"
                        value={customSourceName}
                        onChange={e => setCustomSourceName(e.target.value)}
                        autoFocus
                      />
                    )}
                  </div>
                </td>
                <td className="p-0 border">
                  <input 
                    type="number" 
                    placeholder="--" 
                    className="w-full h-full p-3 bg-white text-right font-bold text-red-600 outline-none text-sm placeholder:text-red-300 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]"
                    value={manualWithdrawal}
                    onChange={e => { setManualWithdrawal(e.target.value); setManualDeposit(""); }}
                  />
                </td>
                <td className="p-0 border">
                  <input 
                    type="number" 
                    placeholder="+" 
                    className="w-full h-full p-3 bg-white text-right font-bold text-green-700 outline-none text-sm placeholder:text-green-300 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]"
                    value={manualDeposit}
                    onChange={e => { setManualDeposit(e.target.value); setManualWithdrawal(""); }}
                  />
                </td>
                <td className="p-3 border text-right text-slate-400 bg-yellow-50/20 font-bold font-mono">-</td>
                <td className="p-3 border text-center">
                  <button 
                    type="button"
                    onClick={handleManualEntry} 
                    className="bg-slate-800 text-white text-xs px-4 py-2 font-bold rounded-lg hover:bg-slate-900 transition-colors cursor-pointer shadow-sm"
                  >
                    Save
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
