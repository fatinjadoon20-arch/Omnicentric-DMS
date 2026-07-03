"use client";

import { useState } from "react";
import Link from "next/link";
import { addProduct, deleteProduct, recordProductSales, editProductPrice } from "./actions";
import { exportToPDF } from "@/lib/pdfExport";

type Product = { id: string; name: string; price: number };
type OrderBooker = { id: string; name: string };
type ProductSale = { id: string; date: Date; quantity: number; bookerId: string; productId: string };

export default function ProductSalesClient({
  companyId,
  companyName,
  products,
  bookers,
  sales
}: {
  companyId: string;
  companyName: string;
  products: Product[];
  bookers: OrderBooker[];
  sales: ProductSale[];
}) {
  const [activeTab, setActiveTab] = useState<"setup" | "record" | "report">("setup");
  
  // Setup State
  const [setupError, setSetupError] = useState("");
  const [setupLoading, setSetupLoading] = useState(false);
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);

  // Record State
  const [recordError, setRecordError] = useState("");
  const [recordLoading, setRecordLoading] = useState(false);

  // Report State
  const [reportDate, setReportDate] = useState(new Date().toISOString().split('T')[0]);

  // Actions
  async function handleAddProduct(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSetupLoading(true);
    setSetupError("");
    
    const formData = new FormData(e.currentTarget);
    const res = await addProduct(companyId, formData);
    if (res.error) setSetupError(res.error);
    else (e.target as HTMLFormElement).reset();
    
    setSetupLoading(false);
  }

  async function handleDeleteProduct(id: string) {
    if (confirm("Are you sure? This will also delete all sales history for this product!")) {
      await deleteProduct(companyId, id);
    }
  }

  async function handleEditPrice(e: React.FormEvent<HTMLFormElement>, productId: string) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    await editProductPrice(companyId, productId, formData);
    setEditingPriceId(null);
  }

  async function handleRecordSales(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setRecordLoading(true);
    setRecordError("");
    
    const formData = new FormData(e.currentTarget);
    const res = await recordProductSales(companyId, formData);
    if (res.error) setRecordError(res.error);
    else {
      (e.target as HTMLFormElement).reset();
      alert("Sales recorded successfully!");
    }
    
    setRecordLoading(false);
  }

  // Calculate Report Data
  const filteredSales = sales.filter(s => {
    const saleDate = new Date(s.date).toISOString().split('T')[0];
    return saleDate === reportDate;
  });

  const reportData = products.map(p => {
    const pSales = filteredSales.filter(s => s.productId === p.id);
    const totalQty = pSales.reduce((sum, s) => sum + s.quantity, 0);
    return { product: p, totalQty };
  }).filter(data => data.totalQty > 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href={`/companies/${companyId}`} className="text-sm font-medium text-teal-600 hover:underline mb-2 inline-block">
          &larr; Back to {companyName}
        </Link>
        <div className="flex items-center gap-3 bg-white p-6 rounded-xl border border-teal-100 shadow-sm">
          <span className="text-4xl">📦</span>
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Product Sales Tracker</h1>
            <p className="text-slate-500 font-medium">Track quantities of products sold by order bookers</p>
          </div>
          <div className="ml-auto">
            <button
              onClick={() => {
                exportToPDF({
                  title: `${companyName} Daily Product Sales & Summary Report`,
                  subtitle: `Date: ${reportDate}`,
                  filename: `product_sales_${companyName}_${reportDate}.pdf`,
                  head: [["Product Name", "Unit Price", "Total Quantity Sold", "Total Revenue Equivalent"]],
                  body: reportData.map(d => [
                    d.product.name,
                    `${d.product.price} RS`,
                    `${d.totalQty} Units`,
                    `${(d.totalQty * d.product.price).toLocaleString()} RS`
                  ]),
                  foot: [["TOTAL", "-", `${reportData.reduce((s, d) => s + d.totalQty, 0)} Units`, `${reportData.reduce((s, d) => s + (d.totalQty * d.product.price), 0).toLocaleString()} RS`]],
                  stats: [
                    { label: "Total Units Sold", value: `${reportData.reduce((s, d) => s + d.totalQty, 0)} Units` },
                    { label: "Gross Sales Value", value: `${reportData.reduce((s, d) => s + (d.totalQty * d.product.price), 0).toLocaleString()} RS` }
                  ]
                });
              }}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer"
            >
              <span>📄</span> Export Sales PDF
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
        <button 
          className={`flex-1 py-3 px-4 rounded-lg font-bold transition-all ${activeTab === "setup" ? "bg-white text-teal-700 shadow border border-teal-100" : "text-slate-500 hover:bg-slate-100"}`}
          onClick={() => setActiveTab("setup")}
        >
          ⚙️ 1. Products Setup
        </button>
        <button 
          className={`flex-1 py-3 px-4 rounded-lg font-bold transition-all ${activeTab === "record" ? "bg-white text-teal-700 shadow border border-teal-100" : "text-slate-500 hover:bg-slate-100"}`}
          onClick={() => setActiveTab("record")}
        >
          📝 2. Record Sales
        </button>
        <button 
          className={`flex-1 py-3 px-4 rounded-lg font-bold transition-all ${activeTab === "report" ? "bg-white text-teal-700 shadow border border-teal-100" : "text-slate-500 hover:bg-slate-100"}`}
          onClick={() => setActiveTab("report")}
        >
          📊 3. Sales Report
        </button>
      </div>

      {/* Tab Contents */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm min-h-[500px]">
        
        {/* SETUP TAB */}
        {activeTab === "setup" && (
          <div className="max-w-2xl mx-auto space-y-8">
            <div>
              <h2 className="text-xl font-bold mb-4">Add New Product</h2>
              {setupError && <div className="text-red-600 bg-red-50 p-3 rounded mb-4 text-sm font-bold">{setupError}</div>}
              <form onSubmit={handleAddProduct} className="flex flex-col sm:flex-row gap-4">
                <input 
                  type="text" 
                  name="name" 
                  placeholder="Product Name (e.g. 1.5L Water Bottle)" 
                  required
                  className="flex-[2] border-2 border-slate-200 p-3 rounded-lg font-bold outline-none focus:border-teal-500"
                />
                <input 
                  type="number" 
                  name="price" 
                  step="0.01"
                  min="0"
                  placeholder="Price" 
                  className="flex-1 border-2 border-slate-200 p-3 rounded-lg font-bold outline-none focus:border-teal-500"
                />
                <button 
                  disabled={setupLoading}
                  className="bg-teal-600 hover:bg-teal-700 text-white font-bold px-6 py-3 rounded-lg transition-colors whitespace-nowrap"
                >
                  {setupLoading ? "Adding..." : "+ Add Product"}
                </button>
              </form>
            </div>

            <div>
              <h2 className="text-xl font-bold mb-4">Current Products ({products.length})</h2>
              <div className="space-y-2">
                {products.length === 0 ? (
                  <p className="text-slate-500 text-center py-8 border-2 border-dashed border-slate-200 rounded-xl">No products added yet.</p>
                ) : (
                  products.map(p => (
                    <div key={p.id} className="flex justify-between items-center bg-slate-50 p-4 rounded-lg border border-slate-100 hover:border-teal-200 transition-colors">
                      <div className="flex-1">
                        <span className="font-bold text-slate-700 block">{p.name}</span>
                        {editingPriceId === p.id ? (
                          <form onSubmit={(e) => handleEditPrice(e, p.id)} className="mt-2 flex gap-2">
                            <input type="number" name="price" step="0.01" min="0" defaultValue={p.price} className="w-24 border-2 border-slate-300 rounded p-1 text-sm outline-none" required />
                            <button type="submit" className="bg-teal-600 text-white px-2 py-1 rounded text-sm font-bold">Save</button>
                            <button type="button" onClick={() => setEditingPriceId(null)} className="bg-slate-300 text-slate-700 px-2 py-1 rounded text-sm font-bold">Cancel</button>
                          </form>
                        ) : (
                          <span className="text-sm font-bold text-slate-500">Price: {p.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {editingPriceId !== p.id && (
                          <button 
                            onClick={() => setEditingPriceId(p.id)}
                            className="text-teal-600 hover:bg-teal-50 px-3 py-1.5 rounded text-sm font-bold transition-colors border border-teal-200"
                          >
                            Edit Price
                          </button>
                        )}
                        <button 
                          onClick={() => handleDeleteProduct(p.id)}
                          className="text-red-500 hover:text-red-700 hover:bg-red-50 px-3 py-1.5 rounded text-sm font-bold transition-colors border border-red-100"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* RECORD TAB */}
        {activeTab === "record" && (
          <div className="max-w-3xl mx-auto space-y-6">
            <h2 className="text-2xl font-black text-slate-800 border-b pb-4">Record Daily Sales</h2>
            {products.length === 0 ? (
              <div className="text-center py-12 bg-yellow-50 text-yellow-800 rounded-xl border border-yellow-200 font-bold">
                Please add products in the "Products Setup" tab first.
              </div>
            ) : bookers.length === 0 ? (
              <div className="text-center py-12 bg-yellow-50 text-yellow-800 rounded-xl border border-yellow-200 font-bold">
                No order bookers found for this company. Please add bookers first.
              </div>
            ) : (
              <form onSubmit={handleRecordSales} className="space-y-8">
                {recordError && <div className="text-red-600 bg-red-50 p-3 rounded text-sm font-bold">{recordError}</div>}
                
                <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 mb-6">
                  <label className="block text-sm font-bold text-slate-600 mb-2 uppercase tracking-wider">Date</label>
                  <input 
                    type="date" 
                    name="date" 
                    defaultValue={new Date().toISOString().split('T')[0]}
                    className="w-full sm:w-auto border-2 border-slate-300 p-3 rounded-lg font-bold outline-none focus:border-teal-500"
                  />
                </div>

                <div className="overflow-x-auto border-2 border-slate-200 rounded-xl shadow-sm">
                  <table className="w-full text-left bg-white">
                    <thead className="bg-slate-800 text-white">
                      <tr>
                        <th className="p-4 font-bold tracking-wider uppercase text-sm border-r border-slate-700 sticky left-0 bg-slate-800 z-10 min-w-[200px]">Order Booker</th>
                        {products.map(p => (
                          <th key={p.id} className="p-4 font-bold tracking-wider uppercase text-xs text-center border-r border-slate-700 min-w-[120px]">{p.name}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bookers.map((booker, idx) => (
                        <tr key={booker.id} className={idx % 2 === 0 ? "bg-white hover:bg-teal-50 transition-colors group" : "bg-slate-50 hover:bg-teal-50 transition-colors group"}>
                          <td className="p-4 font-bold text-slate-800 border-r border-slate-200 sticky left-0 bg-inherit shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] group-hover:bg-teal-50 z-10">{booker.name}</td>
                          {products.map(product => (
                            <td key={product.id} className="p-2 border-r border-slate-200">
                              <input 
                                type="number" 
                                name={`qty_${booker.id}_${product.id}`} 
                                min="0"
                                placeholder="0"
                                className="w-full border-2 border-transparent focus:border-teal-500 p-2 rounded-lg text-center font-mono font-bold text-teal-700 outline-none bg-transparent hover:bg-white focus:bg-white transition-colors"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="pt-4">
                  <button 
                    type="submit" 
                    disabled={recordLoading}
                    className="w-full bg-slate-900 hover:bg-black text-white font-black text-lg py-4 rounded-xl transition-all shadow-md hover:shadow-lg"
                  >
                    {recordLoading ? "Saving Sales..." : "Save Sales Records"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* REPORT TAB */}
        {activeTab === "report" && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-50 p-6 rounded-xl border border-slate-200">
              <h2 className="text-2xl font-black text-slate-800">Daily Sales Report</h2>
              <div className="flex items-center gap-3">
                <label className="text-sm font-bold text-slate-500 uppercase tracking-wider">Date:</label>
                <input 
                  type="date" 
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  className="border-2 border-slate-300 p-2 rounded-lg font-bold outline-none focus:border-teal-500 bg-white"
                />
              </div>
            </div>

            {reportData.length === 0 ? (
              <div className="text-center py-16 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="text-4xl block mb-4">📭</span>
                <p className="text-slate-500 font-bold">No sales recorded for {reportDate}</p>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <table className="w-full text-left">
                  <thead className="bg-slate-800 text-white">
                    <tr>
                      <th className="p-4 font-bold tracking-wider uppercase text-sm">Product Name</th>
                      <th className="p-4 font-bold tracking-wider uppercase text-sm text-right w-48">Total Units Sold</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportData.map((data, idx) => (
                      <tr key={data.product.id} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}>
                        <td className="p-4 font-bold text-slate-800">{data.product.name}</td>
                        <td className="p-4 font-black font-mono text-teal-700 text-right text-lg">{data.totalQty.toLocaleString()}</td>
                      </tr>
                    ))}
                    <tr className="bg-teal-50 border-t-2 border-teal-200">
                      <td className="p-4 font-black text-teal-900 text-right uppercase tracking-wider text-sm">Total Across All Products:</td>
                      <td className="p-4 font-black font-mono text-teal-900 text-right text-xl">
                        {reportData.reduce((sum, d) => sum + d.totalQty, 0).toLocaleString()}
                      </td>
                    </tr>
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
