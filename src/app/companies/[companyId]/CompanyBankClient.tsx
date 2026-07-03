"use client";

import { useState } from "react";
import { createBankAccount, deleteBankAccount } from "@/app/companies/actions";
import type { BankAccount } from "@prisma/client";
import Link from "next/link";

export default function CompanyBankClient({ 
  companyId, 
  bankAccounts 
}: { 
  companyId: string, 
  bankAccounts: BankAccount[] 
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const formData = new FormData(e.currentTarget);
    formData.append("companyId", companyId);
    
    const result = await createBankAccount(formData);
    if (result?.error) {
      setError(result.error);
    } else {
      (e.target as HTMLFormElement).reset();
      setShowModal(false);
    }
    setLoading(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center border-b border-slate-200/80 pb-4">
        <div>
          <h2 className="text-base font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>🏦 Division Bank Accounts</span>
          </h2>
          <p className="text-xs font-semibold text-slate-400 mt-0.5">Commercial accounts and running cash balances registered under this division</p>
        </div>
        <button 
          onClick={() => setShowModal(true)}
          className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer"
        >
          <span>+ Add Account</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {bankAccounts.map((bank) => (
          <Link 
            key={bank.id} 
            href={`/banks/${bank.id}`}
            className="group bg-white hover:bg-slate-900 border border-slate-200/80 hover:border-slate-800 p-5 rounded-2xl flex flex-col justify-between shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-200 cursor-pointer relative"
          >
            <button
              type="button"
              onClick={async (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (confirm(`Are you sure you want to delete bank account "${bank.name}"? All associated transactions will be deleted.`)) {
                  setDeletingId(bank.id);
                  const res = await deleteBankAccount(companyId, bank.id);
                  if (res.error) {
                    alert(res.error);
                  }
                  setDeletingId(null);
                }
              }}
              disabled={deletingId === bank.id}
              className="absolute top-4 right-4 p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-800 transition-all opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-pointer shadow-xs border border-rose-200 z-10 disabled:opacity-50"
              title="Delete Bank Account"
            >
              {deletingId === bank.id ? (
                <div className="w-4 h-4 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              )}
            </button>

            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-slate-100 group-hover:bg-slate-800 transition-colors flex items-center justify-center text-2xl shrink-0 border border-slate-200/50 group-hover:border-slate-700">
                🏦
              </div>
              <div className="text-left">
                <h3 className="font-black text-base text-slate-900 group-hover:text-white leading-tight transition-colors">{bank.name}</h3>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mt-0.5">Running Balance</span>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 group-hover:border-slate-800 flex items-center justify-between">
              <span className="text-lg font-black font-mono text-emerald-600 group-hover:text-emerald-400 transition-colors">
                {bank.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-xs font-bold text-slate-400 group-hover:text-slate-500">RS</span>
              </span>
              <span className="text-slate-300 group-hover:text-slate-500 text-xs font-bold transition-colors">
                &rarr;
              </span>
            </div>
          </Link>
        ))}
        {bankAccounts.length === 0 && (
          <div className="col-span-full text-center py-10 text-slate-400 font-semibold text-sm bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            No bank accounts registered for this division yet.
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-sm relative">
            <button 
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-black font-bold text-xl"
            >
              &times;
            </button>
            <h2 className="text-xl font-bold mb-4">Add Division Bank Account</h2>
            {error && <div className="bg-red-50 text-red-600 p-3 rounded mb-4 text-sm">{error}</div>}
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-bold mb-1 text-gray-700">Bank Name / Alias</label>
                <input type="text" name="name" required className="input-field bg-gray-50" placeholder="e.g. ABL 29" />
              </div>
              <button type="submit" disabled={loading} className="bg-green-600 text-white hover:bg-green-700 font-bold rounded-lg w-full py-3 mt-2 transition-colors">
                {loading ? "Registering..." : "Add Bank Account"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
