"use client";

import { useState, useEffect } from "react";
import { submitDailySheet } from "@/app/transactions/actions";
import type { BankAccount } from "@prisma/client";

export default function DailySheetClient({
  bookerId,
  bankAccounts,
}: {
  bookerId: string;
  bankAccounts: BankAccount[];
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [deposits, setDeposits] = useState<{ id: number, bankId: string, amount: number }[]>([]);
  
  // Real-time calculation state
  const [cashDeposit, setCashDeposit] = useState<number>(0);

  // PKR Denominations State
  const denominations = [5000, 1000, 500, 100, 50, 20, 10];
  const [noteCounts, setNoteCounts] = useState<Record<number, number>>({});

  useEffect(() => {
    const total = denominations.reduce((acc, d) => acc + ((noteCounts[d] || 0) * d), 0);
    setCashDeposit(total);
  }, [noteCounts]);

  const handleNoteChange = (denom: number, val: string) => {
    const count = parseInt(val) || 0;
    setNoteCounts(prev => ({ ...prev, [denom]: count }));
  };

  const sumBankDeposits = deposits.reduce((acc, d) => acc + (d.amount || 0), 0);
  const totalGrossCalculated = cashDeposit + sumBankDeposits;
  const inUseCalculated = 0;

  const addDeposit = () => {
    setDeposits([...deposits, { id: Date.now(), bankId: "", amount: 0 }]);
  };

  const updateDeposit = (id: number, field: string, value: string) => {
    setDeposits(deposits.map(d => d.id === id ? { ...d, [field]: field === "amount" ? parseFloat(value) || 0 : value } : d));
  };

  const removeDeposit = (id: number) => {
    setDeposits(deposits.filter(d => d.id !== id));
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    
    if (deposits.some(d => !d.bankId || d.amount <= 0)) {
      setError("All bank deposits must have an account selected and amount > 0.");
      setLoading(false);
      return;
    }

    const formData = new FormData(e.currentTarget);
    formData.append("bookerId", bookerId); 
    formData.append("deposits", JSON.stringify(deposits.map(d => ({ bankId: d.bankId, amount: d.amount }))));
    
    const result = await submitDailySheet(formData);

    if (result?.error) {
      setError(result.error);
    } else {
      (e.target as HTMLFormElement).reset();
      setDeposits([]);
      setNoteCounts({});
      setCashDeposit(0);
    }
    setLoading(false);
  }

  return (
    <div className="card border-black border-2 shadow-lg">
      <h2 className="text-xl font-bold mb-4 bg-black text-white p-3 -mx-6 -mt-6 rounded-t-lg">Daily Cash Settlement Engine</h2>
      {error && <div className="text-red-500 mb-4">{error}</div>}
      
      <form onSubmit={handleSubmit} className="space-y-6 mt-4">
        <div>
          <label className="block text-sm font-bold mb-1">Date</label>
          <input type="date" name="date" required className="input-field" defaultValue={new Date().toISOString().split('T')[0]} />
        </div>

        <div className="p-4 bg-gray-100 rounded-lg border border-gray-300">
          <label className="block text-sm font-bold mb-1 uppercase tracking-wider text-black">1. Total Gross Collection</label>
          <div className="text-2xl font-black text-slate-900 mt-1" id="calculated-total-gross">
            {totalGrossCalculated.toFixed(2)} RS
          </div>
          <p className="text-[10px] text-gray-500 mt-1 font-medium">
            Calculated as: Physical Cash ({cashDeposit.toFixed(2)} RS) + Bank Deposits ({sumBankDeposits.toFixed(2)} RS)
          </p>
          <input type="hidden" name="totalCash" value={totalGrossCalculated} />
        </div>

        <div className="border-t border-gray-200 pt-4">
          <label className="block text-sm font-bold mb-1 uppercase tracking-wider text-green-700">2. Physical Cash Deposit (PKR)</label>
          <p className="text-xs text-gray-500 mb-4">Enter the count of each currency note submitted to the cashier.</p>
          
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mb-4">
            {denominations.map(denom => (
              <div key={denom} className="flex flex-col bg-green-50 border border-green-200 p-2 rounded">
                <span className="text-xs font-bold text-green-800 mb-1">{denom} RS Note</span>
                <input 
                  type="number" min="0" step="1"
                  value={noteCounts[denom] || ""}
                  onChange={e => handleNoteChange(denom, e.target.value)}
                  className="input-field py-1 text-sm text-center font-mono" placeholder="Count" 
                />
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center bg-green-100 p-3 rounded border border-green-300">
            <span className="font-bold text-green-900 uppercase text-sm">Calculated Cash Total:</span>
            <span className="font-bold text-xl text-green-900">{cashDeposit.toFixed(2)} RS</span>
          </div>
          {/* Hidden input to pass the total to the server action */}
          <input type="hidden" name="cashDeposit" value={cashDeposit} />
          <input type="hidden" name="noteCounts" value={JSON.stringify(noteCounts)} />
        </div>

        <div className="border-t border-gray-200 pt-4">
          <div className="flex justify-between items-center mb-2">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-blue-700">3. Bank Deposits</h3>
              <p className="text-xs text-gray-500">Funds transferred or deposited to division bank accounts.</p>
            </div>
            <button type="button" onClick={addDeposit} className="text-xs bg-blue-100 text-blue-800 hover:bg-blue-200 px-3 py-1.5 rounded font-bold transition">
              + Split Deposit
            </button>
          </div>
          
          <div className="space-y-3 mt-3">
            {deposits.map((d) => (
              <div key={d.id} className="flex gap-2 items-end p-3 bg-blue-50 border border-blue-100 rounded">
                <div className="flex-1">
                  <label className="block text-xs font-bold mb-1 text-blue-900">Target Account</label>
                  <select 
                    value={d.bankId} 
                    onChange={(e) => updateDeposit(d.id, "bankId", e.target.value)} 
                    required 
                    className="input-field bg-white text-sm py-1.5"
                  >
                    <option value="">Select Account...</option>
                    {bankAccounts.map(b => (
                      <option key={b.id} value={b.id}>{b.name} (Bal: {b.balance})</option>
                    ))}
                  </select>
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-bold mb-1 text-blue-900">Amount</label>
                  <input 
                    type="number" step="0.01" 
                    value={d.amount || ""} 
                    onChange={(e) => updateDeposit(d.id, "amount", e.target.value)} 
                    required 
                    className="input-field text-sm py-1.5" placeholder="Amount" 
                  />
                </div>
                <button type="button" onClick={() => removeDeposit(d.id)} className="px-3 py-1.5 bg-red-100 text-red-700 hover:bg-red-200 rounded text-sm font-bold">X</button>
              </div>
            ))}
            {deposits.length === 0 && <p className="text-xs text-gray-400 italic">No bank deposits added.</p>}
          </div>
        </div>

        <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-lg mt-4">
          {loading ? "Processing..." : "Submit Daily Sheet"}
        </button>
      </form>
    </div>
  );
}
