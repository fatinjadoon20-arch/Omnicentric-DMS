"use client";

import { useState } from "react";
import { createBooker } from "@/app/bookers/actions";
import Link from "next/link";
import type { OrderBooker } from "@prisma/client";

export default function CompanyDetailsClient({ 
  companyId, 
  bookers 
}: { 
  companyId: string, 
  bookers: OrderBooker[] 
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const formData = new FormData(e.currentTarget);
    formData.append("companyId", companyId);
    
    const result = await createBooker(formData);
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
            <span>🧑‍💼 Assigned Field Operators</span>
          </h2>
          <p className="text-xs font-semibold text-slate-400 mt-0.5">Active order bookers and sales agents operating under this division</p>
        </div>
        <button 
          onClick={() => setShowModal(true)}
          className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer"
        >
          <span>+ Add Operator</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {bookers.map((booker) => (
          <Link href={`/bookers/${booker.id}`} key={booker.id} className="group bg-white hover:bg-slate-900 border border-slate-200/80 hover:border-slate-800 p-4 rounded-2xl flex items-center justify-between shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-200 cursor-pointer">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 group-hover:bg-slate-800 flex items-center justify-center font-black text-slate-800 group-hover:text-white text-sm shrink-0 transition-colors">
                {booker.name.charAt(0).toUpperCase()}
              </div>
              <div className="text-left">
                <h3 className="font-bold text-sm text-slate-900 group-hover:text-white leading-tight transition-colors">{booker.name}</h3>
                <p className="text-[10px] text-slate-400 group-hover:text-slate-400 font-mono mt-0.5">ID: {booker.id.slice(0, 8)}</p>
              </div>
            </div>
            <span className="text-slate-300 group-hover:text-slate-500 text-xs font-bold transition-colors">
              &rarr;
            </span>
          </Link>
        ))}
        {bookers.length === 0 && (
          <div className="col-span-full text-center py-10 text-slate-400 font-semibold text-sm bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            No field operators assigned to this division yet.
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
            <h2 className="text-xl font-bold mb-4">Assign New Order Booker</h2>
            {error && <div className="bg-red-50 text-red-600 p-3 rounded mb-4 text-sm">{error}</div>}
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-bold mb-1 text-gray-700">Booker Name</label>
                <input type="text" name="name" required className="input-field bg-gray-50" placeholder="e.g. John Doe" />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-3 mt-2">
                {loading ? "Assigning..." : "Assign Booker"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
