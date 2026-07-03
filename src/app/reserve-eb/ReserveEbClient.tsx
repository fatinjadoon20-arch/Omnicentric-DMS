"use client";

import { useState } from "react";
import { processReserveTransaction } from "./actions";
import { exportToPDF } from "@/lib/pdfExport";

export default function ReserveEbClient({
  reserve,
  transactions
}: {
  reserve: any;
  transactions: any[];
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sourceType, setSourceType] = useState("TAPAL");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const formData = new FormData(e.currentTarget);
    const result = await processReserveTransaction(reserve.id, formData);

    if (result.error) {
      setError(result.error);
    } else {
      (e.target as HTMLFormElement).reset();
    }
    
    setLoading(false);
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-slate-900 text-white rounded-lg flex items-center justify-center text-2xl shadow-sm">
            🏦
          </div>
          <div>
            <h1 className="text-3xl font-black tracking-tight text-slate-900">Reserve EB</h1>
            <p className="text-slate-500 font-medium text-sm">Global Reserve Cash Management</p>
          </div>
        </div>
        <div className="bg-slate-50 px-6 py-4 rounded-xl border border-slate-100 flex flex-col items-end">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Current Reserve</span>
          <span className="text-4xl font-black font-mono text-emerald-600">
            {reserve.balance.toLocaleString()} <span className="text-lg text-emerald-400">RS</span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Transaction Form */}
        <div className="lg:col-span-1">
          <div className="card sticky top-8">
            <h2 className="text-xl font-bold mb-4">New Transaction</h2>
            {error && (
              <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm font-bold border border-red-100">
                {error}
              </div>
            )}
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-bold mb-1 text-slate-700">Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="cursor-pointer border-2 border-slate-200 rounded-lg p-3 text-center hover:bg-slate-50 transition-colors has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50 has-[:checked]:text-emerald-700 font-bold">
                    <input type="radio" name="type" value="DEPOSIT" className="sr-only" defaultChecked />
                    Deposit (+)
                  </label>
                  <label className="cursor-pointer border-2 border-slate-200 rounded-lg p-3 text-center hover:bg-slate-50 transition-colors has-[:checked]:border-red-500 has-[:checked]:bg-red-50 has-[:checked]:text-red-700 font-bold">
                    <input type="radio" name="type" value="WITHDRAWAL" className="sr-only" />
                    Withdraw (-)
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold mb-1 text-slate-700">Amount (RS)</label>
                <input 
                  type="number" 
                  name="amount" 
                  required 
                  step="0.01"
                  min="0"
                  className="input-field font-mono text-lg font-bold placeholder:font-sans placeholder:font-normal" 
                  placeholder="0.00" 
                />
              </div>
              
              <div>
                <label className="block text-sm font-bold mb-1 text-slate-700">Source / Description</label>
                <select 
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value)}
                  className="input-field mb-2"
                  name={sourceType === "Other" ? undefined : "source"}
                >
                  <option value="TAPAL">TAPAL</option>
                  <option value="CBL">CBL</option>
                  <option value="ENGRO">ENGRO</option>
                  <option value="DIVISION">DIVISION</option>
                  <option value="RETURN">RETURN</option>
                  <option value="NEW INDUCT">NEW INDUCT</option>
                  <option value="BUDGET TRSFER">BUDGET TRSFER</option>
                  <option value="Other">Other (Enter Manually)</option>
                </select>
                
                {sourceType === "Other" && (
                  <input 
                    type="text" 
                    name="source" 
                    required 
                    className="input-field mt-2" 
                    placeholder="Enter manual source description..." 
                  />
                )}
              </div>

              <button 
                type="submit" 
                disabled={loading} 
                className="btn-primary w-full py-4 text-lg mt-4 shadow-md hover:shadow-lg transition-all"
              >
                {loading ? "Processing..." : "Submit Transaction"}
              </button>
            </form>
          </div>
        </div>

        {/* Ledger */}
        <div className="lg:col-span-2">
          <div className="card">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Reserve Ledger Statement</h2>
              <button
                onClick={() => {
                  exportToPDF({
                    title: "Reserve (EB) Account Ledger Statement",
                    filename: `reserve_eb_ledger_${new Date().toISOString().slice(0, 10)}.pdf`,
                    head: [["Date", "Source / Description", "Amount", "Balance After"]],
                    body: transactions.map(t => [
                      new Date(t.createdAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
                      t.source,
                      `${t.amount > 0 ? '+' : ''}${t.amount.toLocaleString()} RS`,
                      `${t.balanceAfter.toLocaleString()} RS`
                    ]),
                    stats: [
                      { label: "Current Reserve Balance", value: `${reserve?.balance?.toLocaleString() ?? 0} RS` },
                      { label: "Total Transactions", value: `${transactions.length}` }
                    ]
                  });
                }}
                className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white px-4 py-2 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer"
              >
                <span>📄</span> Export PDF Ledger
              </button>
            </div>
            
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="p-4 font-bold text-sm text-slate-500 uppercase">Date</th>
                    <th className="p-4 font-bold text-sm text-slate-500 uppercase">Source</th>
                    <th className="p-4 font-bold text-sm text-slate-500 uppercase text-right">Amount</th>
                    <th className="p-4 font-bold text-sm text-slate-500 uppercase text-right">Balance After</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-slate-400 font-medium italic">
                        No transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    transactions.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-4 text-sm text-slate-600 whitespace-nowrap">
                          {new Date(t.createdAt).toLocaleString('en-GB', {
                            day: '2-digit', month: 'short', year: 'numeric',
                            hour: '2-digit', minute: '2-digit'
                          })}
                        </td>
                        <td className="p-4 font-medium text-slate-800">
                          {t.source}
                        </td>
                        <td className="p-4 text-right font-bold font-mono">
                          <span className={t.type === 'DEPOSIT' ? 'text-emerald-600' : 'text-red-600'}>
                            {t.type === 'DEPOSIT' ? '+' : '-'} {t.amount.toLocaleString()}
                          </span>
                        </td>
                        <td className="p-4 text-right font-bold font-mono text-slate-900 bg-slate-50/50">
                          {t.balanceAfter.toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
