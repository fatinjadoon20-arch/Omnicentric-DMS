"use client";

import { useState } from "react";
import Link from "next/link";
import { receiveStock } from "./actions";
import { exportToPDF } from "@/lib/pdfExport";

type Product = { id: string; name: string; stockCount: number };
type StockTransaction = { id: string; date: Date; type: string; quantity: number; description: string | null; product: { name: string } };

export default function InventoryClient({
  companyId,
  companyName,
  products,
  transactions
}: {
  companyId: string;
  companyName: string;
  products: Product[];
  transactions: StockTransaction[];
}) {
  const [activeTab, setActiveTab] = useState<"current" | "receive" | "history">("current");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleReceiveStock(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    
    const formData = new FormData(e.currentTarget);
    const res = await receiveStock(companyId, formData);
    if (res.error) setError(res.error);
    else {
      (e.target as HTMLFormElement).reset();
      alert("Stock received successfully!");
      setActiveTab("current");
    }
    
    setLoading(false);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href={`/companies/${companyId}`} className="text-sm font-medium text-blue-600 hover:underline mb-2 inline-block">
          &larr; Back to {companyName}
        </Link>
        <div className="flex items-center gap-3 bg-white p-6 rounded-xl border border-blue-100 shadow-sm">
          <span className="text-4xl">📋</span>
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Inventory & Stock</h1>
            <p className="text-slate-500 font-medium">Manage warehouse inventory and supplier deliveries</p>
          </div>
          <div className="ml-auto">
            <button
              onClick={() => {
                exportToPDF({
                  title: `${companyName} Inventory Stock Valuation & Sheet`,
                  filename: `inventory_${companyName}_${new Date().toISOString().slice(0, 10)}.pdf`,
                  head: [["Product Name", "Available Units in Stock"]],
                  body: products.map(p => [p.name, `${p.stockCount} Units`]),
                  stats: [
                    { label: "Total SKUs", value: `${products.length}` },
                    { label: "Total Units in Stock", value: `${products.reduce((s, p) => s + p.stockCount, 0)} Units` }
                  ]
                });
              }}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer"
            >
              <span>📄</span> Export Stock PDF
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
        <button 
          className={`flex-1 py-3 px-4 rounded-lg font-bold transition-all ${activeTab === "current" ? "bg-white text-blue-700 shadow border border-blue-100" : "text-slate-500 hover:bg-slate-100"}`}
          onClick={() => setActiveTab("current")}
        >
          📦 1. Current Stock
        </button>
        <button 
          className={`flex-1 py-3 px-4 rounded-lg font-bold transition-all ${activeTab === "receive" ? "bg-white text-blue-700 shadow border border-blue-100" : "text-slate-500 hover:bg-slate-100"}`}
          onClick={() => setActiveTab("receive")}
        >
          📥 2. Receive Stock
        </button>
        <button 
          className={`flex-1 py-3 px-4 rounded-lg font-bold transition-all ${activeTab === "history" ? "bg-white text-blue-700 shadow border border-blue-100" : "text-slate-500 hover:bg-slate-100"}`}
          onClick={() => setActiveTab("history")}
        >
          🕒 3. Stock History
        </button>
      </div>

      {/* Tab Contents */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm min-h-[500px]">
        
        {/* CURRENT STOCK TAB */}
        {activeTab === "current" && (
          <div className="max-w-4xl mx-auto space-y-6">
            <h2 className="text-2xl font-black text-slate-800">Current Warehouse Stock</h2>
            
            {products.length === 0 ? (
              <div className="text-center py-12 bg-slate-50 text-slate-500 rounded-xl border border-slate-200 font-bold">
                No products found. Please add products in the Product Sales module first.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {products.map(p => (
                  <div key={p.id} className="bg-white border-2 border-slate-100 p-6 rounded-xl shadow-sm hover:border-blue-200 transition-colors flex flex-col justify-between">
                    <span className="font-bold text-slate-600 mb-2">{p.name}</span>
                    <div className="flex items-end justify-between">
                      <span className="text-sm font-bold text-slate-400 uppercase tracking-wider">Units</span>
                      <span className={`text-3xl font-black font-mono ${p.stockCount <= 0 ? "text-red-500" : "text-blue-700"}`}>
                        {p.stockCount.toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* RECEIVE STOCK TAB */}
        {activeTab === "receive" && (
          <div className="max-w-3xl mx-auto space-y-6">
            <h2 className="text-2xl font-black text-slate-800 border-b pb-4">Receive Supplier Stock</h2>
            {products.length === 0 ? (
              <div className="text-center py-12 bg-yellow-50 text-yellow-800 rounded-xl border border-yellow-200 font-bold">
                No products found to receive stock for.
              </div>
            ) : (
              <form onSubmit={handleReceiveStock} className="space-y-8">
                {error && <div className="text-red-600 bg-red-50 p-3 rounded text-sm font-bold">{error}</div>}
                
                <div className="grid grid-cols-2 gap-6 bg-slate-50 p-6 rounded-xl border border-slate-200">
                  <div>
                    <label className="block text-sm font-bold text-slate-600 mb-2 uppercase tracking-wider">Date Received</label>
                    <input 
                      type="date" 
                      name="date" 
                      defaultValue={new Date().toISOString().split('T')[0]}
                      className="w-full border-2 border-slate-300 p-3 rounded-lg font-bold outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-600 mb-2 uppercase tracking-wider">Description</label>
                    <input 
                      type="text" 
                      name="description" 
                      placeholder="e.g. Supplier Delivery #1234"
                      className="w-full border-2 border-slate-300 p-3 rounded-lg font-bold outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-bold mb-4 text-slate-700">Enter Quantities Received</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {products.map(p => (
                      <div key={p.id} className="flex justify-between items-center bg-white border-2 border-slate-100 p-4 rounded-xl shadow-sm focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-50 transition-all">
                        <div>
                          <span className="font-bold text-slate-700 block">{p.name}</span>
                          <span className="text-xs font-bold text-slate-400">Current: {p.stockCount}</span>
                        </div>
                        <input 
                          type="number" 
                          name={`qty_${p.id}`} 
                          min="0"
                          placeholder="+0"
                          className="w-24 border-2 border-slate-200 p-2 rounded-lg text-right font-mono font-bold text-blue-700 outline-none focus:border-blue-500"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4">
                  <button 
                    type="submit" 
                    disabled={loading}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black text-lg py-4 rounded-xl transition-all shadow-md hover:shadow-lg"
                  >
                    {loading ? "Processing..." : "Save Received Stock"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* HISTORY TAB */}
        {activeTab === "history" && (
          <div className="max-w-4xl mx-auto space-y-6">
            <h2 className="text-2xl font-black text-slate-800">Stock Transaction Ledger</h2>

            {transactions.length === 0 ? (
              <div className="text-center py-16 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="text-4xl block mb-4">📭</span>
                <p className="text-slate-500 font-bold">No stock transactions found.</p>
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
                        <td className={`p-4 font-black font-mono text-right text-lg ${tx.type === "ADDITION" ? "text-blue-600" : "text-red-500"}`}>
                          {tx.type === "ADDITION" ? "+" : "-"}{tx.quantity.toLocaleString()}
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
