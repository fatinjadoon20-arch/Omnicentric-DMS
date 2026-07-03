"use client";

import { useState } from "react";
import { toggleBankTransactionVerification } from "@/app/transactions/actions";
import Link from "next/link";
import { exportToPDF } from "@/lib/pdfExport";

interface Booker {
  id: string;
  name: string;
}

interface Transaction {
  id: string;
  date: Date;
  type: string;
  source: string;
  amount: number;
  bookerId: string | null;
  orderBooker: Booker | null;
  description: string | null;
  status: string;
  createdAt: Date;
}

interface BankAccount {
  id: string;
  name: string;
  balance: number;
}

export default function BankTransactionsClient({ 
  bankAccount, 
  initialTransactions 
}: { 
  bankAccount: BankAccount; 
  initialTransactions: any[];
}) {
  const [transactions, setTransactions] = useState<Transaction[]>(initialTransactions);

  const handleToggleVerification = async (txId: string, verified: boolean) => {
    // Optimistic update
    setTransactions(prev => 
      prev.map(tx => tx.id === txId ? { ...tx, status: verified ? "CLEARED" : "PENDING" } : tx)
    );

    const res = await toggleBankTransactionVerification(txId, verified);
    if (res?.error) {
      alert("Failed to update status: " + res.error);
      // Revert status
      setTransactions(prev => 
        prev.map(tx => tx.id === txId ? { ...tx, status: !verified ? "CLEARED" : "PENDING" } : tx)
      );
    }
  };

  // Sort and calculate running balances dynamically
  const sortedTransactions = [...transactions].sort((a, b) => {
    const dateA = new Date(a.date).getTime();
    const dateB = new Date(b.date).getTime();
    if (dateA !== dateB) return dateA - dateB;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  let runningAcc = 0;
  const transactionsWithRunningBalance = sortedTransactions.map(tx => {
    if (tx.type === "DEPOSIT") {
      runningAcc += tx.amount;
    } else {
      runningAcc -= tx.amount;
    }
    return {
      ...tx,
      runningBalance: runningAcc
    };
  });

  const displayTransactions = transactionsWithRunningBalance;

  return (
    <div className="card !p-0 overflow-hidden shadow-md border border-gray-200 bg-white">
      <div className="border-b border-gray-200 p-5 flex justify-between items-center bg-gray-50/50">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Ledger Statement</h2>
          <p className="text-xs text-gray-500 mt-0.5">Chronological record of transactions showing withdrawals, deposits, balance, and verification.</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold bg-gray-200/80 px-3 py-1.5 rounded-full text-gray-700">
            {displayTransactions.length} {displayTransactions.length === 1 ? 'Transaction' : 'Transactions'}
          </span>
          <button
            onClick={() => {
              exportToPDF({
                title: `${bankAccount.name} Account Ledger Statement`,
                filename: `bank_transactions_${bankAccount.name}_${new Date().toISOString().slice(0, 10)}.pdf`,
                head: [["Date", "Source / Description", "Withdrawal (-- / Dr)", "Deposit (+ / Cr)", "Running Balance", "Status"]],
                body: displayTransactions.map(tx => [
                  new Date(tx.date).toISOString().slice(0, 10),
                  tx.source === "MANUAL" ? (tx.orderBooker ? `${tx.orderBooker.name} (MANUAL)` : tx.description || "MANUAL ENTRY") : tx.source === "COMBINED CASH" ? "COMBINED CASH COLLECTION" : (tx.orderBooker ? tx.orderBooker.name : tx.description || "DAILY SHEET COLLECTION"),
                  tx.type === "WITHDRAWAL" ? tx.amount.toLocaleString() : "-",
                  tx.type === "DEPOSIT" ? tx.amount.toLocaleString() : "-",
                  `${tx.runningBalance.toLocaleString()} RS`,
                  tx.status
                ]),
                stats: [
                  { label: "Current Bank Balance", value: `${bankAccount.balance.toLocaleString()} RS` },
                  { label: "Total Transactions", value: `${displayTransactions.length}` }
                ]
              });
            }}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white px-4 py-2 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer"
          >
            <span>📄</span> Export PDF
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse" id="bank-ledger-table">
          <thead className="bg-gray-100 border-b border-gray-300">
            <tr>
              <th className="px-6 py-4 text-xs font-bold text-gray-600 uppercase tracking-wider text-left w-32">DATE</th>
              <th className="px-6 py-4 text-xs font-bold text-gray-600 uppercase tracking-wider text-left">SOURCE / DESCRIPTION</th>
              <th className="px-6 py-4 text-xs font-bold text-gray-600 uppercase tracking-wider text-right w-36 bg-red-50/50">WITHDRAWAL (-- / Dr)</th>
              <th className="px-6 py-4 text-xs font-bold text-gray-600 uppercase tracking-wider text-right w-36 bg-green-50/50">DEPOSIT (+ / Cr)</th>
              <th className="px-6 py-4 text-xs font-bold text-gray-600 uppercase tracking-wider text-right w-44 bg-yellow-50/50">BALANCE</th>
              <th className="px-6 py-4 text-xs font-bold text-gray-600 uppercase tracking-wider text-center w-24">VERIFY</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {/* Opening Balance Row */}
            <tr className="bg-gray-50 font-bold border-b border-gray-200">
              <td className="px-6 py-4 whitespace-nowrap text-gray-500 font-mono text-xs">
                {displayTransactions[0] 
                  ? new Date(displayTransactions[0].date).toISOString().slice(0, 10) 
                  : new Date().toISOString().slice(0, 10)}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-gray-600 uppercase tracking-wider text-[11px] font-extrabold">
                🏦 OPENING BALANCE
              </td>
              <td className="px-6 py-4 whitespace-nowrap bg-gray-100/10"></td>
              <td className="px-6 py-4 whitespace-nowrap bg-gray-100/10"></td>
              <td className="px-6 py-4 whitespace-nowrap text-right text-gray-900 bg-yellow-50/30 font-mono font-bold text-sm">
                0.00 RS
              </td>
              <td className="px-6 py-4 whitespace-nowrap"></td>
            </tr>

            {displayTransactions.map((tx) => {
              const sheetDate = new Date(tx.date).toISOString().slice(0, 10);
              const submissionTime = new Date(tx.createdAt).toISOString().replace('T', ' ').slice(0, 16);
              const isCleared = tx.status === "CLEARED";
              const depositVal = tx.type === "DEPOSIT" ? tx.amount : 0;
              const withdrawVal = tx.type === "WITHDRAWAL" ? tx.amount : 0;
              
              return (
                <tr 
                  key={tx.id} 
                  className={`hover:bg-gray-50/70 transition-colors group border-b border-gray-200 ${isCleared ? "bg-green-50/10" : ""}`}
                  id={`transaction-row-${tx.id}`}
                >
                  <td className="px-6 py-4 whitespace-nowrap text-gray-600 font-mono text-sm">
                    {sheetDate}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-700 font-medium">
                    <div className="flex items-center gap-2">
                      <span className={`w-6 h-6 rounded-full font-bold flex items-center justify-center text-[10px] border ${
                        tx.source === 'COMBINED CASH'
                          ? "bg-green-50 text-green-700 border-green-100"
                          : tx.orderBooker 
                            ? "bg-blue-50 text-blue-700 border-blue-100" 
                            : "bg-purple-50 text-purple-700 border-purple-100"
                      }`}>
                        {tx.source === 'COMBINED CASH'
                          ? "C"
                          : tx.orderBooker 
                            ? tx.orderBooker.name.charAt(0).toUpperCase() 
                            : (tx.description?.charAt(0).toUpperCase() || "E")}
                      </span>
                      <div>
                        <div className={`text-sm font-bold ${
                          tx.source === 'COMBINED CASH'
                            ? "text-green-700"
                            : tx.orderBooker
                              ? "text-gray-900"
                              : "text-purple-700"
                        }`}>
                          {tx.source === 'MANUAL'
                            ? (tx.orderBooker ? `${tx.orderBooker.name.toUpperCase()} (MANUAL)` : tx.description?.toUpperCase() || "MANUAL")
                            : tx.source === 'COMBINED CASH'
                              ? 'COMBINED CASH'
                              : (tx.orderBooker ? tx.orderBooker.name.toUpperCase() : tx.description?.toUpperCase() || "DAILY")}
                        </div>
                        <div className="text-[9px] text-gray-400 font-mono" title="Submission timestamp">
                          Ref: {submissionTime}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-bold text-red-600 bg-red-50/10 font-mono">
                    {withdrawVal > 0 ? withdrawVal.toLocaleString(undefined, { minimumFractionDigits: 2 }) : "-"}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-bold text-green-700 bg-green-50/10 font-mono">
                    {depositVal > 0 ? depositVal.toLocaleString(undefined, { minimumFractionDigits: 2 }) : "-"}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-mono font-bold text-slate-800 bg-yellow-50/20">
                    {tx.runningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })} RS
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <input 
                      type="checkbox" 
                      checked={isCleared} 
                      onChange={e => handleToggleVerification(tx.id, e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300 text-green-600 focus:ring-green-500 cursor-pointer shadow-sm"
                      title="Verify with bank statement"
                    />
                  </td>
                </tr>
              );
            })}

            {/* Closing Balance Row */}
            <tr className="bg-gray-100 font-extrabold border-t-2 border-gray-300 border-b-2 border-gray-300">
              <td className="px-6 py-4 whitespace-nowrap text-gray-500 font-mono text-xs">
                {displayTransactions[displayTransactions.length - 1] 
                  ? new Date(displayTransactions[displayTransactions.length - 1].date).toISOString().slice(0, 10) 
                  : new Date().toISOString().slice(0, 10)}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-gray-800 uppercase tracking-wider text-[11px] font-black">
                🏦 CLOSING BALANCE
              </td>
              <td className="px-6 py-4 whitespace-nowrap bg-gray-200/20"></td>
              <td className="px-6 py-4 whitespace-nowrap bg-gray-200/20"></td>
              <td className="px-6 py-4 whitespace-nowrap text-right text-gray-900 bg-yellow-100/50 font-mono font-bold text-sm">
                {runningAcc.toLocaleString(undefined, { minimumFractionDigits: 2 })} RS
              </td>
              <td className="px-6 py-4 whitespace-nowrap"></td>
            </tr>

            {displayTransactions.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center text-gray-400 py-12 italic bg-gray-50/50">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <span className="text-3xl opacity-50">📂</span>
                    <span>No transactions have been recorded for this bank account.</span>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
