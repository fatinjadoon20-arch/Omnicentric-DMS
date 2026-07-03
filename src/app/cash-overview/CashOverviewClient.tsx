"use client";

import { useState } from "react";
import { getCashOverviewByDate } from "./actions";
import { exportToPDF } from "@/lib/pdfExport";

interface CashBreakdown {
  id: string;
  note5000: number;
  note1000: number;
  note500: number;
  note100: number;
  note50: number;
  note20: number;
  note10: number;
  coins: number;
  dailySheet: {
    totalCash: number;
    cashDeposit: number;
    orderBooker: {
      name: string;
      company: {
        name: string;
      }
    }
  }
}

export default function CashOverviewClient({ initialBreakdowns }: { initialBreakdowns: CashBreakdown[] }) {
  const [breakdowns, setBreakdowns] = useState<CashBreakdown[]>(initialBreakdowns);
  const [targetDate, setTargetDate] = useState(new Date().toISOString().split("T")[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleFilter = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const result = await getCashOverviewByDate(targetDate);
    if (result.error) {
      setError(result.error);
    } else if (result.breakdowns) {
      setBreakdowns(result.breakdowns);
    }
    setLoading(false);
  };

  // Aggregations
  const total5000 = breakdowns.reduce((acc, b) => acc + b.note5000, 0);
  const total1000 = breakdowns.reduce((acc, b) => acc + b.note1000, 0);
  const total500 = breakdowns.reduce((acc, b) => acc + b.note500, 0);
  const total100 = breakdowns.reduce((acc, b) => acc + b.note100, 0);
  const total50 = breakdowns.reduce((acc, b) => acc + b.note50, 0);
  const total20 = breakdowns.reduce((acc, b) => acc + b.note20, 0);
  const total10 = breakdowns.reduce((acc, b) => acc + b.note10, 0);
  const totalCoins = breakdowns.reduce((acc, b) => acc + (b.coins || 0), 0);

  const totalValue = 
    (total5000 * 5000) + 
    (total1000 * 1000) + 
    (total500 * 500) + 
    (total100 * 100) + 
    (total50 * 50) + 
    (total20 * 20) + 
    (total10 * 10);

  const totalDeclaredCash = breakdowns.reduce((acc, b) => acc + b.dailySheet.cashDeposit, 0);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold mb-2">End of Day Cash Overview</h1>
          <p className="text-gray-600">Reconcile physical cash and denominations submitted by vans.</p>
        </div>
      </div>

      <div className="card bg-white border border-slate-200 shadow-sm">
        <form onSubmit={handleFilter} className="flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1 max-w-sm">
            <label className="block text-xs font-bold mb-1 text-slate-600 uppercase tracking-wide">Target Date</label>
            <input 
              type="date" 
              value={targetDate} 
              onChange={(e) => setTargetDate(e.target.value)} 
              required 
              className="input-field py-2 text-sm"
            />
          </div>
          <button 
            type="submit" 
            disabled={loading}
            className="btn-primary py-2.5 px-6 font-bold text-sm tracking-wide uppercase bg-slate-900 hover:bg-slate-800 transition-colors w-full md:w-auto"
          >
            {loading ? "Loading..." : "View Overview"}
          </button>
          <button
            type="button"
            onClick={() => {
              exportToPDF({
                title: `End of Day Cash Overview Reconciliation (${targetDate})`,
                filename: `cash_overview_${targetDate}.pdf`,
                head: [["Company", "Van / Booker", "5000x", "1000x", "500x", "100x", "50x", "20x", "10x", "Coins", "Physical Total", "Declared Cash"]],
                body: breakdowns.map(b => {
                  const physical = (b.note5000*5000)+(b.note1000*1000)+(b.note500*500)+(b.note100*100)+(b.note50*50)+(b.note20*20)+(b.note10*10)+b.coins;
                  return [
                    b.dailySheet.orderBooker.company.name,
                    b.dailySheet.orderBooker.name,
                    b.note5000, b.note1000, b.note500, b.note100, b.note50, b.note20, b.note10, b.coins,
                    `${physical.toLocaleString()} RS`,
                    `${b.dailySheet.cashDeposit.toLocaleString()} RS`
                  ];
                }),
                foot: [[
                  "TOTAL", "-",
                  total5000, total1000, total500, total100, total50, total20, total10, totalCoins,
                  `${(totalValue + totalCoins).toLocaleString()} RS`,
                  `${totalDeclaredCash.toLocaleString()} RS`
                ]],
                stats: [
                  { label: "Total Physical Cash Collected", value: `${(totalValue + totalCoins).toLocaleString()} RS` },
                  { label: "Total Declared Cash", value: `${totalDeclaredCash.toLocaleString()} RS` }
                ]
              });
            }}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer h-10"
          >
            <span>📄</span> Export PDF
          </button>
        </form>
        {error && <div className="mt-4 bg-red-50 text-red-600 p-3 rounded text-sm font-medium">{error}</div>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 card !p-0 border border-slate-200 shadow-sm bg-white overflow-hidden">
          <div className="border-b border-slate-200 p-4 bg-slate-50/50 flex justify-between items-center">
            <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Aggregated Notes (PKR)</h2>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg text-center">
                <div className="text-xs font-bold text-slate-500 mb-1">5000 RS</div>
                <div className="text-2xl font-black text-slate-800">{total5000}</div>
                <div className="text-[10px] text-slate-400 font-mono mt-1">= {total5000 * 5000}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg text-center">
                <div className="text-xs font-bold text-slate-500 mb-1">1000 RS</div>
                <div className="text-2xl font-black text-slate-800">{total1000}</div>
                <div className="text-[10px] text-slate-400 font-mono mt-1">= {total1000 * 1000}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg text-center">
                <div className="text-xs font-bold text-slate-500 mb-1">500 RS</div>
                <div className="text-2xl font-black text-slate-800">{total500}</div>
                <div className="text-[10px] text-slate-400 font-mono mt-1">= {total500 * 500}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg text-center">
                <div className="text-xs font-bold text-slate-500 mb-1">100 RS</div>
                <div className="text-2xl font-black text-slate-800">{total100}</div>
                <div className="text-[10px] text-slate-400 font-mono mt-1">= {total100 * 100}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg text-center">
                <div className="text-xs font-bold text-slate-500 mb-1">50 RS</div>
                <div className="text-xl font-bold text-slate-700">{total50}</div>
                <div className="text-[10px] text-slate-400 font-mono mt-1">= {total50 * 50}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg text-center">
                <div className="text-xs font-bold text-slate-500 mb-1">20 RS</div>
                <div className="text-xl font-bold text-slate-700">{total20}</div>
                <div className="text-[10px] text-slate-400 font-mono mt-1">= {total20 * 20}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg text-center">
                <div className="text-xs font-bold text-slate-500 mb-1">10 RS</div>
                <div className="text-xl font-bold text-slate-700">{total10}</div>
                <div className="text-[10px] text-slate-400 font-mono mt-1">= {total10 * 10}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="card bg-slate-900 text-white shadow-xl flex flex-col justify-center border-0">
          <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6 border-b border-slate-700 pb-2">Reconciliation</h2>
          
          <div className="space-y-6">
            <div>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1">Calculated Note Value</p>
              <p className="text-4xl font-black text-green-400">{totalValue.toLocaleString()} RS</p>
            </div>
            
            <div>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1">Declared Cash Receipts</p>
              <p className="text-2xl font-bold text-white">{totalDeclaredCash.toLocaleString()} RS</p>
            </div>

            <div className="pt-4 border-t border-slate-700">
              <p className="text-[10px] text-slate-400 italic">
                {totalValue === totalDeclaredCash 
                  ? "Values match perfectly. Cash is reconciled." 
                  : `Discrepancy of ${Math.abs(totalValue - totalDeclaredCash)} RS detected!`}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Breakdown per booker */}
      <div className="card !p-0 overflow-hidden shadow-sm border border-slate-200 bg-white mt-8">
        <div className="border-b border-slate-200 p-4 bg-slate-50/50">
          <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Submitted Sheets on {targetDate}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="table-container w-full">
            <thead>
              <tr>
                <th>Division</th>
                <th>Booker</th>
                <th className="text-right">Declared Physical Cash</th>
                <th className="text-right">Notes Breakdown Val</th>
              </tr>
            </thead>
            <tbody>
              {breakdowns.map((b) => {
                const bTotal = (b.note5000*5000)+(b.note1000*1000)+(b.note500*500)+(b.note100*100)+(b.note50*50)+(b.note20*20)+(b.note10*10);
                return (
                  <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                    <td className="font-bold text-slate-700">{b.dailySheet.orderBooker.company.name}</td>
                    <td className="font-medium">{b.dailySheet.orderBooker.name}</td>
                    <td className="text-right font-bold text-slate-800">{b.dailySheet.cashDeposit.toLocaleString()} RS</td>
                    <td className={`text-right font-mono font-bold ${bTotal !== b.dailySheet.cashDeposit ? 'text-red-600' : 'text-green-600'}`}>
                      {bTotal.toLocaleString()} RS
                    </td>
                  </tr>
                );
              })}
              {breakdowns.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-gray-500 py-8 italic bg-slate-50/20">
                    No cash breakdown records found for this date.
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
