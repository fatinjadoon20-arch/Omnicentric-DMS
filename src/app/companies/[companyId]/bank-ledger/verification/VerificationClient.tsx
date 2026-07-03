"use client";

import { useState, useEffect } from "react";
import { 
  getVerificationTransactions, 
  toggleBankTransactionVerification, 
  bulkVerifyBankTransactions 
} from "@/app/transactions/actions";
import { exportToPDF } from "@/lib/pdfExport";

type BankAccount = { id: string; name: string; balance: number };
type Transaction = { 
  id: string; 
  type: string; 
  source: string; 
  amount: number; 
  status: string; 
  isVerified?: boolean; 
  verifiedAt?: string | null; 
  date: string; 
  description: string | null; 
  bankAccountId: string;
  bankAccount?: BankAccount;
  orderBooker?: { id: string; name: string };
};

export default function VerificationClient({ companyId }: { companyId: string }) {
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedBankId, setSelectedBankId] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState<'PENDING' | 'VERIFIED' | 'ALL'>('PENDING');
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [processing, setProcessing] = useState(false);

  const fetchTransactions = async () => {
    setLoading(true);
    const res = await getVerificationTransactions(companyId, selectedBankId, filterStatus);
    if (res.bankAccounts) setBankAccounts(res.bankAccounts);
    if (res.transactions) setTransactions(res.transactions as any[]);
    setSelectedIds([]);
    setLoading(false);
  };

  useEffect(() => {
    fetchTransactions();
  }, [selectedBankId, filterStatus]);

  const handleToggleSingle = async (txId: string, currentStatus?: boolean) => {
    setProcessing(true);
    await toggleBankTransactionVerification(txId, !currentStatus);
    await fetchTransactions();
    setProcessing(false);
  };

  const handleBulkVerify = async () => {
    const toVerify = selectedIds.length > 0 
      ? selectedIds 
      : transactions.filter(t => !t.isVerified).map(t => t.id);

    if (toVerify.length === 0) return alert("No pending entries to verify.");
    if (!confirm(`Are you sure you want to verify and lock ${toVerify.length} bank entries?`)) return;

    setProcessing(true);
    await bulkVerifyBankTransactions(toVerify);
    await fetchTransactions();
    setProcessing(false);
  };

  const toggleSelectAll = () => {
    const pendingIds = transactions.filter(t => !t.isVerified).map(t => t.id);
    if (selectedIds.length === pendingIds.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pendingIds);
    }
  };

  const toggleSelectOne = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(item => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  // Stats
  const pendingCount = transactions.filter(t => !t.isVerified).length;
  const verifiedCount = transactions.filter(t => t.isVerified).length;
  const pendingAmount = transactions.filter(t => !t.isVerified).reduce((acc, t) => acc + t.amount, 0);

  return (
    <div className="space-y-6">
      {/* Top Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-amber-500 to-orange-600 p-6 rounded-2xl shadow-md text-white flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-xs font-extrabold uppercase tracking-widest text-amber-100">Pending Verification</span>
            <span className="text-2xl">⏳</span>
          </div>
          <div className="mt-4">
            <div className="text-4xl font-black">{pendingCount} <span className="text-lg font-bold">Entries</span></div>
            <div className="text-xs font-semibold text-amber-100 mt-1">Totaling {pendingAmount.toLocaleString()} RS</div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-600 to-teal-700 p-6 rounded-2xl shadow-md text-white flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-100">Verified & Locked</span>
            <span className="text-2xl">🛡️</span>
          </div>
          <div className="mt-4">
            <div className="text-4xl font-black">{verifiedCount} <span className="text-lg font-bold">Entries</span></div>
            <div className="text-xs font-semibold text-emerald-100 mt-1">Audited and confirmed accurate</div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-slate-800 to-indigo-950 p-6 rounded-2xl shadow-md text-white flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-xs font-extrabold uppercase tracking-widest text-slate-300">Active Accounts</span>
            <span className="text-2xl">🏦</span>
          </div>
          <div className="mt-4">
            <div className="text-4xl font-black">{bankAccounts.length} <span className="text-lg font-bold">Banks</span></div>
            <div className="text-xs font-semibold text-slate-300 mt-1">Combined Liquid Balance: {bankAccounts.reduce((a, b) => a + b.balance, 0).toLocaleString()} RS</div>
          </div>
        </div>
      </div>

      {/* Filter and Bulk Action Bar */}
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-col">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Filter Account</label>
            <select
              value={selectedBankId}
              onChange={e => setSelectedBankId(e.target.value)}
              className="border p-2 rounded-xl font-bold text-slate-800 bg-slate-50 outline-none text-sm shadow-sm"
            >
              <option value="ALL">All Bank Accounts</option>
              {bankAccounts.map(b => (
                <option key={b.id} value={b.id}>{b.name.toUpperCase()}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-col">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Verification Status</label>
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setFilterStatus('PENDING')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase transition-all ${
                  filterStatus === 'PENDING' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ⏳ Pending
              </button>
              <button
                onClick={() => setFilterStatus('VERIFIED')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase transition-all ${
                  filterStatus === 'VERIFIED' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ✔ Verified
              </button>
              <button
                onClick={() => setFilterStatus('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase transition-all ${
                  filterStatus === 'ALL' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Entries
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {filterStatus !== 'VERIFIED' && pendingCount > 0 && (
            <button
              onClick={handleBulkVerify}
              disabled={processing}
              className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold px-5 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 text-sm"
            >
              <span>🛡️</span>
              {selectedIds.length > 0 
                ? `Verify Selected (${selectedIds.length})` 
                : `Bulk Verify All Pending (${pendingCount})`}
            </button>
          )}

          <button
            onClick={() => {
              exportToPDF({
                title: "Executive Verification Center Audit Log",
                subtitle: `Filter Status: ${filterStatus} | Bank Filter: ${selectedBankId === 'ALL' ? 'All Banks' : bankAccounts.find(b => b.id === selectedBankId)?.name}`,
                filename: `verification_audit_${filterStatus}_${new Date().toISOString().slice(0, 10)}.pdf`,
                head: [["Date", "Bank Account", "Source / Description", "Amount", "Status"]],
                body: transactions.map(tx => [
                  new Date(tx.date).toISOString().slice(0, 10),
                  tx.bankAccount?.name || "-",
                  tx.source === 'MANUAL' ? (tx.orderBooker ? `${tx.orderBooker.name} (MANUAL)` : tx.description || "MANUAL") : tx.source === 'COMBINED CASH' ? 'COMBINED CASH' : (tx.orderBooker ? tx.orderBooker.name : tx.description || "DAILY"),
                  `${tx.type === 'DEPOSIT' ? '+' : '-'}${tx.amount.toLocaleString()} RS`,
                  tx.isVerified ? "VERIFIED" : "PENDING"
                ]),
                stats: [
                  { label: "Total Shown Entries", value: `${transactions.length}` },
                  { label: "Pending Verification", value: `${pendingCount}` }
                ]
              });
            }}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer"
          >
            <span>📄</span> Export Audit Log PDF
          </button>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="py-16 text-center font-bold text-slate-400">Loading audit ledger...</div>
        ) : transactions.length === 0 ? (
          <div className="py-16 text-center flex flex-col items-center justify-center space-y-2">
            <span className="text-4xl">✨</span>
            <div className="font-extrabold text-slate-600 text-lg">No entries found for this filter</div>
            <div className="text-xs text-slate-400">All transactions under this category are audited and up to date.</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                  {filterStatus !== 'VERIFIED' && (
                    <th className="p-4 w-10 text-center">
                      <input 
                        type="checkbox"
                        checked={transactions.filter(t => !t.isVerified).length > 0 && selectedIds.length === transactions.filter(t => !t.isVerified).length}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                    </th>
                  )}
                  <th className="p-4">Date</th>
                  <th className="p-4">Bank Account</th>
                  <th className="p-4">Source / Description</th>
                  <th className="p-4 text-right">Type</th>
                  <th className="p-4 text-right">Amount</th>
                  <th className="p-4 text-center">Audit Status</th>
                  <th className="p-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {transactions.map(tx => {
                  const txDate = new Date(tx.date).toLocaleDateString('en-GB', {
                    day: '2-digit', month: 'short', year: 'numeric'
                  });
                  const isPending = !tx.isVerified;

                  return (
                    <tr key={tx.id} className={`hover:bg-slate-50/80 transition-colors ${isPending ? 'bg-amber-50/10' : ''}`}>
                      {filterStatus !== 'VERIFIED' && (
                        <td className="p-4 text-center">
                          {isPending && (
                            <input 
                              type="checkbox"
                              checked={selectedIds.includes(tx.id)}
                              onChange={() => toggleSelectOne(tx.id)}
                              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                            />
                          )}
                        </td>
                      )}
                      <td className="p-4 font-mono text-slate-600 text-xs font-bold">{txDate}</td>
                      <td className="p-4 font-extrabold text-slate-800">
                        <span className="bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200 text-xs uppercase">
                          {tx.bankAccount?.name || "Bank"}
                        </span>
                      </td>
                      <td className="p-4 font-bold text-slate-700 uppercase">
                        {tx.source === 'MANUAL' 
                          ? (tx.orderBooker ? `${tx.orderBooker.name} (MANUAL)` : tx.description || "MANUAL")
                          : (tx.orderBooker ? tx.orderBooker.name : tx.description || tx.source)}
                      </td>
                      <td className="p-4 text-right font-bold">
                        {tx.type === 'DEPOSIT' ? (
                          <span className="text-green-600 bg-green-50 px-2 py-0.5 rounded text-xs">➕ DEPOSIT</span>
                        ) : (
                          <span className="text-red-600 bg-red-50 px-2 py-0.5 rounded text-xs">➖ WITHDRAWAL</span>
                        )}
                      </td>
                      <td className={`p-4 text-right font-mono font-black text-base ${tx.type === 'DEPOSIT' ? 'text-green-700' : 'text-red-600'}`}>
                        {tx.amount.toLocaleString()} RS
                      </td>
                      <td className="p-4 text-center">
                        {tx.isVerified ? (
                          <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 border border-emerald-300 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider shadow-sm">
                            ✔ VERIFIED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 border border-amber-300 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider animate-pulse">
                            ⏳ PENDING
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        <button
                          onClick={() => handleToggleSingle(tx.id, tx.isVerified)}
                          disabled={processing}
                          className={`px-3.5 py-1.5 rounded-xl font-extrabold text-xs transition-all shadow-sm cursor-pointer ${
                            tx.isVerified
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          {tx.isVerified ? 'Revoke' : '✔ Verify Entry'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
