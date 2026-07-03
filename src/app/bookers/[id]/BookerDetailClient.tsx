"use client";

import { useState } from "react";
import { addSalesLedgerEntry, updateCreditLimit } from "./actions";
import type { OrderBooker, BookerSalesLedger } from "@prisma/client";
import Link from "next/link";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function BookerDetailClient({
  booker,
  ledger
}: {
  booker: OrderBooker;
  ledger: BookerSalesLedger[];
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isUpdatingLimit, setIsUpdatingLimit] = useState(false);
  
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  async function handleLimitChange(e: React.FocusEvent<HTMLInputElement>) {
    const newLimit = parseFloat(e.target.value);
    if (isNaN(newLimit)) return;
    
    setIsUpdatingLimit(true);
    await updateCreditLimit(booker.id, newLimit);
    setIsUpdatingLimit(false);
  }

  const filteredLedger = ledger.filter((entry) => {
    if (!startDate && !endDate) return true;
    const entryDate = new Date(entry.createdAt);
    entryDate.setHours(0, 0, 0, 0);
    const start = startDate ? new Date(startDate) : null;
    if (start) start.setHours(0, 0, 0, 0);
    const end = endDate ? new Date(endDate) : null;
    if (end) end.setHours(0, 0, 0, 0);

    if (start && end) return entryDate >= start && entryDate <= end;
    if (start) return entryDate >= start;
    if (end) return entryDate <= end;
    return true;
  });

  const totalFilteredSales = filteredLedger.reduce((sum, entry) => sum + entry.totalSale, 0);
  const totalFilteredCredit = filteredLedger.reduce((sum, entry) => sum + entry.creditAmount, 0);
  const totalFilteredReceived = filteredLedger.reduce((sum, entry) => sum + entry.receivedAmount, 0);

  const generatePDF = () => {
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(18);
    doc.text(`${booker.name} - Sales & Credit Report`, 14, 22);
    
    doc.setFontSize(11);
    doc.setTextColor(100);
    const dateText = (startDate || endDate) 
      ? `Period: ${startDate || 'Start'} to ${endDate || 'Today'}` 
      : 'Period: All Time';
    doc.text(dateText, 14, 30);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 36);

    // Summary Totals
    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text('Summary', 14, 46);
    
    doc.setFontSize(10);
    doc.text(`Total Sales: ${totalFilteredSales.toLocaleString('en-PK')} RS`, 14, 54);
    doc.text(`Total Credit (+): ${totalFilteredCredit.toLocaleString('en-PK')} RS`, 14, 60);
    doc.text(`Total Received (-): ${totalFilteredReceived.toLocaleString('en-PK')} RS`, 14, 66);
    doc.text(`Current Outstanding Balance: ${booker.creditBalance.toLocaleString('en-PK')} RS`, 14, 72);

    // Table
    const tableData = filteredLedger.map(entry => [
      new Date(entry.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      entry.totalSale.toLocaleString('en-PK'),
      entry.creditAmount > 0 ? entry.creditAmount.toLocaleString('en-PK') : '-',
      entry.receivedAmount > 0 ? entry.receivedAmount.toLocaleString('en-PK') : '-',
      entry.balanceAfter.toLocaleString('en-PK')
    ]);

    autoTable(doc, {
      startY: 80,
      head: [['Date', 'Total Sale', 'Credit (+)', 'Received (-)', 'Balance']],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [41, 128, 185] },
      styles: { fontSize: 9, cellPadding: 3 },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right', textColor: [220, 38, 38] },
        3: { halign: 'right', textColor: [22, 163, 74] },
        4: { halign: 'right', fontStyle: 'bold' }
      }
    });

    doc.save(`${booker.name.replace(/\s+/g, '_')}_Ledger.pdf`);
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    
    const formData = new FormData(e.currentTarget);
    const result = await addSalesLedgerEntry(booker.id, formData);
    
    if (result.error) {
      setError(result.error);
    } else {
      (e.target as HTMLFormElement).reset();
    }
    
    setLoading(false);
  }

  return (
    <div className="space-y-8">
      {/* Header and Summary */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <Link href="/bookers" className="text-sm text-blue-600 hover:underline mb-2 inline-block">
            &larr; Back to Fleet
          </Link>
          <h1 className="text-3xl font-bold">{booker.name}'s Sales & Credit</h1>
        </div>
        <div className="bg-white px-6 py-4 rounded-xl shadow-sm border border-gray-100 flex items-center gap-6">
          <div>
            <p className="text-sm text-gray-500 font-medium">Credit Limit</p>
            <div className="relative mt-1">
              {isUpdatingLimit && (
                <div className="absolute inset-0 bg-white/70 flex items-center justify-center z-10 rounded">
                  <span className="text-xs font-bold text-gray-500 animate-pulse">Saving...</span>
                </div>
              )}
              <input 
                type="number" 
                defaultValue={booker.creditLimit}
                onBlur={handleLimitChange}
                className="w-32 p-1 text-2xl font-bold font-mono outline-none border-b-2 border-dashed border-gray-300 focus:border-blue-500 transition-colors bg-transparent"
              />
            </div>
          </div>
          <div className="h-12 w-px bg-gray-200"></div>
          <div>
            <p className="text-sm text-gray-500 font-medium">Outstanding Balance</p>
            <p className={`text-2xl font-bold ${booker.creditBalance > 0 ? 'text-red-600' : 'text-green-600'}`}>
              {booker.creditBalance.toLocaleString('en-PK')} RS
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Entry Form */}
        <div className="lg:col-span-1">
          <div className="card sticky top-8">
            <h2 className="text-xl font-bold mb-4">Record Daily Sales</h2>
            {error && <div className="bg-red-50 text-red-600 p-3 rounded mb-4 text-sm font-medium">{error}</div>}
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">Total Sale</label>
                <input 
                  type="number" 
                  name="totalSale" 
                  required 
                  step="0.01"
                  min="0"
                  className="input-field" 
                  placeholder="0.00" 
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">Credit Gone in Sale (+)</label>
                <input 
                  type="number" 
                  name="creditAmount" 
                  required 
                  step="0.01"
                  min="0"
                  className="input-field" 
                  placeholder="0.00" 
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">Received Amount (-)</label>
                <input 
                  type="number" 
                  name="receivedAmount" 
                  required 
                  step="0.01"
                  min="0"
                  className="input-field" 
                  placeholder="0.00" 
                />
              </div>

              <button 
                type="submit" 
                disabled={loading} 
                className="btn-primary w-full mt-4"
              >
                {loading ? "Recording..." : "Save Entry"}
              </button>
            </form>
          </div>
        </div>

        {/* Ledger */}
        <div className="lg:col-span-2">
          <div className="card">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <h2 className="text-xl font-bold">Sales & Credit Ledger</h2>
              <div className="flex flex-wrap gap-2 items-center text-sm">
                <input 
                  type="date" 
                  className="input-field py-1.5" 
                  value={startDate} 
                  onChange={(e) => setStartDate(e.target.value)} 
                />
                <span className="text-gray-500">to</span>
                <input 
                  type="date" 
                  className="input-field py-1.5" 
                  value={endDate} 
                  onChange={(e) => setEndDate(e.target.value)} 
                />
                <button 
                  onClick={generatePDF}
                  className="ml-2 bg-slate-800 hover:bg-black text-white px-3 py-1.5 rounded transition-colors text-xs font-bold inline-flex items-center gap-1"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  PDF
                </button>
              </div>
            </div>

            {(startDate || endDate) && (
              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
                  <p className="text-xs text-gray-500 font-medium mb-1">Total Sales</p>
                  <p className="text-lg font-bold text-gray-900">{totalFilteredSales.toLocaleString('en-PK')} RS</p>
                </div>
                <div className="bg-red-50/50 p-4 rounded-lg border border-red-100">
                  <p className="text-xs text-gray-500 font-medium mb-1">Total Credit (+)</p>
                  <p className="text-lg font-bold text-red-600">{totalFilteredCredit.toLocaleString('en-PK')} RS</p>
                </div>
                <div className="bg-green-50/50 p-4 rounded-lg border border-green-100">
                  <p className="text-xs text-gray-500 font-medium mb-1">Total Received (-)</p>
                  <p className="text-lg font-bold text-green-600">{totalFilteredReceived.toLocaleString('en-PK')} RS</p>
                </div>
              </div>
            )}
            
            <div className="overflow-x-auto">
              <table className="table-container">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th className="text-right">Total Sale</th>
                    <th className="text-right">Credit (+)</th>
                    <th className="text-right">Received (-)</th>
                    <th className="text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLedger.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center text-gray-500 py-8">
                        No entries recorded yet for this period.
                      </td>
                    </tr>
                  ) : (
                    filteredLedger.map((entry) => (
                      <tr key={entry.id}>
                        <td className="whitespace-nowrap">
                          {new Date(entry.createdAt).toLocaleDateString('en-GB', {
                            day: '2-digit', month: 'short', year: 'numeric'
                          })}
                        </td>
                        <td className="text-right font-medium">
                          {entry.totalSale.toLocaleString('en-PK')}
                        </td>
                        <td className="text-right text-red-600">
                          {entry.creditAmount > 0 ? entry.creditAmount.toLocaleString('en-PK') : '-'}
                        </td>
                        <td className="text-right text-green-600">
                          {entry.receivedAmount > 0 ? entry.receivedAmount.toLocaleString('en-PK') : '-'}
                        </td>
                        <td className="text-right font-bold">
                          {entry.balanceAfter.toLocaleString('en-PK')}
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
