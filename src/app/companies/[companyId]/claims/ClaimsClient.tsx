"use client";

import { useState } from "react";
import Link from "next/link";
import { recordExpiredProducts, settleClaims } from "./actions";
import { exportToPDF } from "@/lib/pdfExport";

type Product = { id: string; name: string; expiredCount: number; price: number };
type ClaimTransaction = { id: string; date: Date; type: string; quantity: number; description: string | null; product: { name: string; price: number } };

export default function ClaimsClient({
  companyId,
  companyName,
  products,
  transactions
}: {
  companyId: string;
  companyName: string;
  products: Product[];
  transactions: ClaimTransaction[];
}) {
  const [activeTab, setActiveTab] = useState<"current" | "record" | "settle" | "history">("current");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProducts, setSelectedProducts] = useState<Product[]>([]);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const filteredProducts = products.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()));

  async function handleRecordExpired(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    
    const formData = new FormData(e.currentTarget);
    const res = await recordExpiredProducts(companyId, formData);
    if (res.error) setError(res.error);
    else {
      (e.target as HTMLFormElement).reset();
      alert("Expired products recorded successfully!");
      setActiveTab("current");
      setSelectedProducts([]);
      setSearchTerm("");
    }
    
    setLoading(false);
  }

  async function handleSettleClaims(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    
    const formData = new FormData(e.currentTarget);
    const res = await settleClaims(companyId, formData);
    if (res.error) setError(res.error);
    else {
      (e.target as HTMLFormElement).reset();
      alert("Claims settled successfully!");
      setActiveTab("current");
      setSelectedProducts([]);
      setSearchTerm("");
    }
    
    setLoading(false);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href={`/companies/${companyId}`} className="text-sm font-medium text-red-600 hover:underline mb-2 inline-block">
          &larr; Back to {companyName}
        </Link>
        <div className="flex items-center gap-3 bg-white p-6 rounded-xl border border-red-100 shadow-sm">
          <span className="text-4xl">♻️</span>
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Claims & Expired Products</h1>
            <p className="text-slate-500 font-medium">Manage expired stock returned from market and settle supplier claims</p>
          </div>
          <div className="ml-auto">
            <button
              onClick={() => {
                exportToPDF({
                  title: `${companyName} Expired Products & Claims Valuation Sheet`,
                  filename: `claims_${companyName}_${new Date().toISOString().slice(0, 10)}.pdf`,
                  head: [["Product Name", "Unit Price", "Expired Units in Stock", "Total Valuation Amount"]],
                  body: products.filter(p => p.expiredCount > 0).map(p => [
                    p.name,
                    `${p.price} RS`,
                    `${p.expiredCount} Units`,
                    `${(p.expiredCount * p.price).toLocaleString()} RS`
                  ]),
                  foot: [["TOTAL", "-", `${products.reduce((s, p) => s + p.expiredCount, 0)} Units`, `${products.reduce((s, p) => s + (p.expiredCount * p.price), 0).toLocaleString()} RS`]],
                  stats: [
                    { label: "Products with Claims", value: `${products.filter(p => p.expiredCount > 0).length}` },
                    { label: "Total Claim Value", value: `${products.reduce((s, p) => s + (p.expiredCount * p.price), 0).toLocaleString()} RS` }
                  ]
                });
              }}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer"
            >
              <span>📄</span> Export Claims PDF
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
        <button 
          className={`flex-1 py-3 px-4 rounded-lg font-bold transition-all ${activeTab === "current" ? "bg-white text-red-700 shadow border border-red-100" : "text-slate-500 hover:bg-slate-100"}`}
          onClick={() => { setActiveTab("current"); setSelectedProducts([]); setSearchTerm(""); }}
        >
          📦 1. Pending Claims
        </button>
        <button 
          className={`flex-1 py-3 px-4 rounded-lg font-bold transition-all ${activeTab === "record" ? "bg-white text-red-700 shadow border border-red-100" : "text-slate-500 hover:bg-slate-100"}`}
          onClick={() => { setActiveTab("record"); setSelectedProducts([]); setSearchTerm(""); }}
        >
          ➕ 2. Record Expired
        </button>
        <button 
          className={`flex-1 py-3 px-4 rounded-lg font-bold transition-all ${activeTab === "settle" ? "bg-white text-red-700 shadow border border-red-100" : "text-slate-500 hover:bg-slate-100"}`}
          onClick={() => { setActiveTab("settle"); setSelectedProducts([]); setSearchTerm(""); }}
        >
          ✅ 3. Settle Claims
        </button>
        <button 
          className={`flex-1 py-3 px-4 rounded-lg font-bold transition-all ${activeTab === "history" ? "bg-white text-red-700 shadow border border-red-100" : "text-slate-500 hover:bg-slate-100"}`}
          onClick={() => { setActiveTab("history"); setSelectedProducts([]); setSearchTerm(""); }}
        >
          🕒 4. Ledger History
        </button>
      </div>

      {/* Tab Contents */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm min-h-[500px]">
        
        {/* CURRENT TAB */}
        {activeTab === "current" && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex justify-between items-center bg-red-50 p-6 rounded-xl border border-red-200">
              <h2 className="text-2xl font-black text-slate-800">Pending Expired Stock</h2>
              <div className="text-right">
                <span className="block text-sm font-bold text-red-600 uppercase tracking-wider">Total Claims Value</span>
                <span className="text-3xl font-black text-slate-900 font-mono">
                  PKR {products.reduce((sum, p) => sum + (p.expiredCount * p.price), 0).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}
                </span>
              </div>
            </div>
            
            {products.length === 0 ? (
              <div className="text-center py-12 bg-slate-50 text-slate-500 rounded-xl border border-slate-200 font-bold">
                No products found in catalog.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {products.map(p => (
                  <div key={p.id} className="bg-white border-2 border-slate-100 p-6 rounded-xl shadow-sm hover:border-red-200 transition-colors flex flex-col justify-between">
                    <span className="font-bold text-slate-600 mb-2">{p.name}</span>
                    <div className="flex items-end justify-between">
                      <div>
                        <span className="block text-sm font-bold text-slate-400 uppercase tracking-wider">Units</span>
                        <span className={`text-3xl font-black font-mono ${p.expiredCount > 0 ? "text-red-600" : "text-slate-300"}`}>
                          {p.expiredCount.toLocaleString()}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Value</span>
                        <span className="text-lg font-bold text-slate-700 font-mono">
                          PKR {(p.expiredCount * p.price).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* RECORD EXPIRED TAB */}
        {activeTab === "record" && (
          <div className="max-w-3xl mx-auto space-y-6">
            <h2 className="text-2xl font-black text-slate-800 border-b pb-4">Record New Expired Products</h2>
            <p className="text-slate-500 font-medium bg-red-50 p-4 rounded-lg border border-red-100">
              Enter items returned from the market. This will <strong>increase</strong> your pending claims count.
            </p>

            {products.length === 0 ? (
              <div className="text-center py-12 bg-yellow-50 text-yellow-800 rounded-xl border border-yellow-200 font-bold">
                No products found.
              </div>
            ) : (
              <form onSubmit={handleRecordExpired} className="space-y-8">
                {error && <div className="text-red-600 bg-red-50 p-3 rounded text-sm font-bold">{error}</div>}
                
                <div className="grid grid-cols-2 gap-6 bg-slate-50 p-6 rounded-xl border border-slate-200">
                  <div>
                    <label className="block text-sm font-bold text-slate-600 mb-2 uppercase tracking-wider">Date</label>
                    <input 
                      type="date" 
                      name="date" 
                      defaultValue={new Date().toISOString().split('T')[0]}
                      className="w-full border-2 border-slate-300 p-3 rounded-lg font-bold outline-none focus:border-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-600 mb-2 uppercase tracking-wider">Description</label>
                    <input 
                      type="text" 
                      name="description" 
                      placeholder="e.g. Returned from Van 1"
                      className="w-full border-2 border-slate-300 p-3 rounded-lg font-bold outline-none focus:border-red-500"
                    />
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-bold mb-4 text-slate-700">Search & Add Products</h3>
                  <div className="relative">
                    <input 
                      type="text"
                      placeholder="Search product by name..."
                      value={searchTerm}
                      onChange={(e) => { setSearchTerm(e.target.value); setIsSearchFocused(true); }}
                      onClick={() => setIsSearchFocused(true)}
                      onFocus={() => setIsSearchFocused(true)}
                      className="w-full border-2 border-slate-200 p-4 rounded-xl font-bold outline-none focus:border-red-500 text-lg mb-2 shadow-sm relative z-20"
                    />
                    {isSearchFocused && (
                      <>
                        <div 
                          className="fixed inset-0 z-10" 
                          onClick={() => setIsSearchFocused(false)}
                        />
                        <div className="absolute top-full left-0 right-0 border border-slate-200 rounded-xl max-h-64 overflow-y-auto bg-white shadow-xl z-20">
                        {filteredProducts.map(p => (
                          <div 
                            key={p.id} 
                            className="p-4 hover:bg-red-50 cursor-pointer border-b border-slate-100 last:border-0 transition-colors flex justify-between items-center"
                            onClick={() => { 
                              if (!selectedProducts.find(sp => sp.id === p.id)) {
                                setSelectedProducts([...selectedProducts, p]);
                              }
                              setSearchTerm(""); 
                              setIsSearchFocused(false); 
                            }}
                          >
                            <span className="font-bold text-slate-800 text-lg">{p.name}</span>
                            <span className="text-sm font-bold text-slate-400 bg-slate-100 px-3 py-1 rounded-full">Pending: {p.expiredCount}</span>
                          </div>
                        ))}
                        {filteredProducts.length === 0 && <div className="p-4 text-slate-500 font-bold text-center">No products found.</div>}
                      </div>
                      </>
                    )}
                  </div>
                </div>

                {selectedProducts.length > 0 && (
                  <div className="space-y-4">
                    <h3 className="text-lg font-bold text-slate-700">Enter Expired Quantities</h3>
                    {selectedProducts.map(sp => (
                      <div key={sp.id} className="bg-red-50 border-2 border-red-200 p-4 rounded-xl flex flex-col sm:flex-row items-center justify-between shadow-sm gap-4">
                        <div className="flex-1 w-full">
                          <span className="font-black text-slate-800 text-xl block mb-1">{sp.name}</span>
                          <span className="text-sm font-bold text-red-600 uppercase tracking-wider">Pending: {sp.expiredCount}</span>
                        </div>
                        <div className="flex items-center gap-4 w-full sm:w-auto">
                          <input 
                            type="number" 
                            name={`qty_${sp.id}`} 
                            min="1"
                            placeholder="Qty"
                            required
                            className="w-full sm:w-32 border-2 border-slate-200 p-4 rounded-xl text-2xl font-mono font-black text-red-700 outline-none focus:border-red-500 focus:ring-4 focus:ring-red-50 transition-all text-center"
                          />
                          <button 
                            type="button" 
                            onClick={() => setSelectedProducts(selectedProducts.filter(x => x.id !== sp.id))}
                            className="text-slate-400 hover:text-red-600 bg-white p-3 rounded-xl border border-slate-200 shadow-sm transition-colors flex-shrink-0"
                            title="Remove"
                          >
                            ❌
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-4">
                  <button 
                    type="submit" 
                    disabled={loading || selectedProducts.length === 0}
                    className="w-full bg-red-600 hover:bg-red-700 text-white font-black text-lg py-4 rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? "Saving..." : `Save Expired Products (${selectedProducts.length})`}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* SETTLE CLAIMS TAB */}
        {activeTab === "settle" && (
          <div className="max-w-3xl mx-auto space-y-6">
            <h2 className="text-2xl font-black text-slate-800 border-b pb-4">Settle Supplier Claims</h2>
            <p className="text-slate-500 font-medium bg-green-50 p-4 rounded-lg border border-green-100 text-green-800">
              Enter quantities accepted by the supplier. This will <strong>decrease</strong> your pending claims count.
            </p>

            {products.length === 0 ? (
              <div className="text-center py-12 bg-yellow-50 text-yellow-800 rounded-xl border border-yellow-200 font-bold">
                No products found.
              </div>
            ) : (
              <form onSubmit={handleSettleClaims} className="space-y-8">
                {error && <div className="text-red-600 bg-red-50 p-3 rounded text-sm font-bold">{error}</div>}
                
                <div className="grid grid-cols-2 gap-6 bg-slate-50 p-6 rounded-xl border border-slate-200">
                  <div>
                    <label className="block text-sm font-bold text-slate-600 mb-2 uppercase tracking-wider">Date Settled</label>
                    <input 
                      type="date" 
                      name="date" 
                      defaultValue={new Date().toISOString().split('T')[0]}
                      className="w-full border-2 border-slate-300 p-3 rounded-lg font-bold outline-none focus:border-green-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-600 mb-2 uppercase tracking-wider">Reference / Note</label>
                    <input 
                      type="text" 
                      name="description" 
                      placeholder="e.g. Credit Note #8892"
                      className="w-full border-2 border-slate-300 p-3 rounded-lg font-bold outline-none focus:border-green-500"
                    />
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-bold mb-4 text-slate-700">Search & Add Products to Settle</h3>
                  <div className="relative">
                    <input 
                      type="text"
                      placeholder="Search product by name..."
                      value={searchTerm}
                      onChange={(e) => { setSearchTerm(e.target.value); setIsSearchFocused(true); }}
                      onClick={() => setIsSearchFocused(true)}
                      onFocus={() => setIsSearchFocused(true)}
                      className="w-full border-2 border-slate-200 p-4 rounded-xl font-bold outline-none focus:border-green-500 text-lg mb-2 shadow-sm relative z-20"
                    />
                    {isSearchFocused && (
                      <>
                        <div 
                          className="fixed inset-0 z-10" 
                          onClick={() => setIsSearchFocused(false)}
                        />
                        <div className="absolute top-full left-0 right-0 border border-slate-200 rounded-xl max-h-64 overflow-y-auto bg-white shadow-xl z-20">
                        {filteredProducts.map(p => (
                          <div 
                            key={p.id} 
                            className="p-4 hover:bg-green-50 cursor-pointer border-b border-slate-100 last:border-0 transition-colors flex justify-between items-center"
                            onClick={() => { 
                              if (!selectedProducts.find(sp => sp.id === p.id)) {
                                setSelectedProducts([...selectedProducts, p]);
                              }
                              setSearchTerm(""); 
                              setIsSearchFocused(false); 
                            }}
                          >
                            <span className="font-bold text-slate-800 text-lg">{p.name}</span>
                            <span className={`text-sm font-bold px-3 py-1 rounded-full ${p.expiredCount > 0 ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-400"}`}>
                              Pending: {p.expiredCount}
                            </span>
                          </div>
                        ))}
                        {filteredProducts.length === 0 && <div className="p-4 text-slate-500 font-bold text-center">No products found.</div>}
                      </div>
                      </>
                    )}
                  </div>
                </div>

                {selectedProducts.length > 0 && (
                  <div className="space-y-4">
                    <h3 className="text-lg font-bold text-slate-700">Enter Settled Quantities</h3>
                    {selectedProducts.map(sp => (
                      <div key={sp.id} className="bg-green-50 border-2 border-green-200 p-4 rounded-xl flex flex-col sm:flex-row items-center justify-between shadow-sm gap-4">
                        <div className="flex-1 w-full">
                          <span className="font-black text-slate-800 text-xl block mb-1">{sp.name}</span>
                          <span className={`text-sm font-bold uppercase tracking-wider ${sp.expiredCount > 0 ? "text-red-600" : "text-slate-400"}`}>
                            Pending: {sp.expiredCount}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 w-full sm:w-auto">
                          <input 
                            type="number" 
                            name={`qty_${sp.id}`} 
                            min="1"
                            max={sp.expiredCount > 0 ? sp.expiredCount : 0}
                            placeholder="Qty"
                            disabled={sp.expiredCount === 0}
                            required
                            className="w-full sm:w-32 border-2 border-slate-200 p-4 rounded-xl text-2xl font-mono font-black text-green-700 outline-none focus:border-green-500 focus:ring-4 focus:ring-green-50 transition-all text-center disabled:bg-slate-100 disabled:text-slate-300"
                          />
                          <button 
                            type="button" 
                            onClick={() => setSelectedProducts(selectedProducts.filter(x => x.id !== sp.id))}
                            className="text-slate-400 hover:text-red-600 bg-white p-3 rounded-xl border border-slate-200 shadow-sm transition-colors flex-shrink-0"
                            title="Remove"
                          >
                            ❌
                          </button>
                        </div>
                        {sp.expiredCount === 0 && (
                          <div className="w-full sm:w-auto text-sm font-bold text-red-500 text-center sm:text-left mt-2 sm:mt-0">
                            No pending claims to settle.
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-4">
                  <button 
                    type="submit" 
                    disabled={loading || selectedProducts.length === 0 || selectedProducts.every(sp => sp.expiredCount === 0)}
                    className="w-full bg-green-600 hover:bg-green-700 text-white font-black text-lg py-4 rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? "Processing..." : `Mark Claims as Settled (${selectedProducts.length})`}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* HISTORY TAB */}
        {activeTab === "history" && (
          <div className="max-w-4xl mx-auto space-y-6">
            <h2 className="text-2xl font-black text-slate-800">Claims Transaction Ledger</h2>

            {transactions.length === 0 ? (
              <div className="text-center py-16 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="text-4xl block mb-4">📭</span>
                <p className="text-slate-500 font-bold">No claim transactions found.</p>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <table className="w-full text-left">
                  <thead className="bg-slate-800 text-white">
                    <tr>
                      <th className="p-4 font-bold tracking-wider uppercase text-sm">Date</th>
                      <th className="p-4 font-bold tracking-wider uppercase text-sm">Product</th>
                      <th className="p-4 font-bold tracking-wider uppercase text-sm">Description</th>
                      <th className="p-4 font-bold tracking-wider uppercase text-sm text-right">Quantity</th>
                      <th className="p-4 font-bold tracking-wider uppercase text-sm text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.map((tx, idx) => (
                      <tr key={tx.id} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}>
                        <td className="p-4 font-bold text-slate-600">
                          {new Date(tx.date).toLocaleDateString('en-GB')}
                        </td>
                        <td className="p-4 font-bold text-slate-800">{tx.product.name}</td>
                        <td className="p-4 font-bold text-slate-600">{tx.description}</td>
                        <td className={`p-4 font-black font-mono text-right text-lg ${tx.type === "NEW_EXPIRED" ? "text-red-600" : "text-green-600"}`}>
                          {tx.type === "NEW_EXPIRED" ? "+" : "-"}{tx.quantity.toLocaleString()}
                        </td>
                        <td className={`p-4 font-bold font-mono text-right text-md ${tx.type === "NEW_EXPIRED" ? "text-red-600" : "text-green-600"}`}>
                          PKR {(tx.quantity * tx.product.price).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
