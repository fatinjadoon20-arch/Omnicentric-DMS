"use client";

import { useState } from "react";
import { addSupplierLedgerEntry } from "./actions";
import type { Company, SupplierLedger } from "@prisma/client";
import Link from "next/link";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function SupplierLedgerClient({
  company,
  ledger
}: {
  company: Company;
  ledger: SupplierLedger[];
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [formType, setFormType] = useState<"invoice" | "deposit">("invoice");
  
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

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

  const totalFilteredInvoice = filteredLedger.reduce((sum, entry) => sum + entry.invoiceAmount, 0);
  const totalFilteredPayment = filteredLedger.reduce((sum, entry) => sum + entry.paymentAmount, 0);

  const generatePDF = () => {
    const doc = new jsPDF();
    
    doc.setFontSize(18);
    doc.text(`${company.name} - Supplier Ledger`, 14, 22);
    
    doc.setFontSize(11);
    doc.setTextColor(100);
    const dateText = (startDate || endDate) 
      ? `Period: ${startDate || 'Start'} to ${endDate || 'Today'}` 
      : 'Period: All Time';
    doc.text(dateText, 14, 30);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 36);

    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text('Summary', 14, 46);
    
    doc.setFontSize(10);
    doc.text(`Total Invoices (We Owe +): ${totalFilteredInvoice.toLocaleString('en-PK')} RS`, 14, 54);
    doc.text(`Total Payments (We Paid -): ${totalFilteredPayment.toLocaleString('en-PK')} RS`, 14, 60);
    doc.text(`Current Outstanding Balance: ${company.supplierBalance.toLocaleString('en-PK')} RS`, 14, 66);

    const tableData = filteredLedger.map(entry => [
      new Date(entry.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      entry.description,
      entry.invoiceAmount > 0 ? entry.invoiceAmount.toLocaleString('en-PK') : '-',
      entry.paymentAmount > 0 ? entry.paymentAmount.toLocaleString('en-PK') : '-',
      entry.balanceAfter.toLocaleString('en-PK')
    ]);

    autoTable(doc, {
      startY: 74,
      head: [['Date', 'Description', 'Invoice / Withdraw (+)', 'Payment / Deposit (-)', 'Balance']],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [142, 36, 170] },
      styles: { fontSize: 9, cellPadding: 3 },
      columnStyles: {
        2: { halign: 'right', textColor: [220, 38, 38] },
        3: { halign: 'right', textColor: [22, 163, 74] },
        4: { halign: 'right', fontStyle: 'bold' }
      }
    });

    doc.save(`${company.name.replace(/\s+/g, '_')}_Supplier_Ledger.pdf`);
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    
    const formData = new FormData(e.currentTarget);
    const result = await addSupplierLedgerEntry(company.id, formData);
    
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
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <Link href={`/companies/${company.id}`} className="text-sm text-purple-600 hover:underline mb-2 inline-block">
            &larr; Back to {company.name}
          </Link>
          <div className="flex items-center gap-3">
            <span className="text-3xl">🏭</span>
            <h1 className="text-3xl font-black text-gray-900 tracking-tight">
              {company.name} Supplier Ledger
            </h1>
          </div>
          <p className="text-sm text-gray-500 mt-1">Record of invoices received from supplier and payments made to them.</p>
        </div>
        <div className="bg-purple-50 border border-purple-100 rounded-xl p-4 flex flex-col items-end min-w-[200px]">
          <span className="text-xs font-bold text-purple-800 uppercase tracking-wider mb-1">Total Outstanding (Payable)</span>
          <span className="text-2xl font-black text-purple-700 font-mono">
            {company.supplierBalance.toLocaleString('en-PK')} RS
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
        {/* Entry Form */}
        <div className="xl:col-span-1">
          <div className="card sticky top-8 border-t-4 border-t-purple-500">
            <div className="flex gap-2 mb-6">
              <button 
                className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${formType === "invoice" ? "bg-purple-100 text-purple-800" : "bg-gray-50 text-gray-500 hover:bg-gray-100"}`}
                onClick={() => { setFormType("invoice"); setError(""); }}
              >
                Invoice / Payment
              </button>
              <button 
                className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${formType === "deposit" ? "bg-purple-100 text-purple-800" : "bg-gray-50 text-gray-500 hover:bg-gray-100"}`}
                onClick={() => { setFormType("deposit"); setError(""); }}
              >
                Deposit / Withdraw
              </button>
            </div>

            <h2 className="text-xl font-bold mb-4">
              {formType === "invoice" ? "Record Transaction" : "Record Deposit / Withdraw"}
            </h2>
            {error && <div className="bg-red-50 text-red-600 p-3 rounded mb-4 text-sm font-medium">{error}</div>}
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">Date</label>
                <input 
                  type="date" 
                  name="date" 
                  className="input-field" 
                  defaultValue={new Date().toISOString().split('T')[0]}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">
                  {formType === "invoice" ? "Description / Source" : "Source / Reason"}
                </label>
                <input 
                  type="text" 
                  name="description" 
                  required 
                  className="input-field placeholder:text-gray-400" 
                  placeholder={formType === "invoice" ? "e.g. Invoice #2045 or Bank Transfer" : "e.g. Cash Deposit or Fund Withdraw"} 
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">
                  {formType === "invoice" ? "Invoice Amount (+)" : "Withdraw Amount (+)"}
                </label>
                <p className="text-[10px] text-gray-500 mb-1">Increases what you owe the company</p>
                <input 
                  type="number" 
                  name="invoiceAmount" 
                  step="0.01"
                  min="0"
                  className="input-field font-mono" 
                  placeholder="0.00" 
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-gray-700">
                  {formType === "invoice" ? "Payment Amount (-)" : "Deposit Amount (-)"}
                </label>
                <p className="text-[10px] text-gray-500 mb-1">Decreases what you owe the company</p>
                <input 
                  type="number" 
                  name="paymentAmount" 
                  step="0.01"
                  min="0"
                  className="input-field font-mono" 
                  placeholder="0.00" 
                />
              </div>

              <button 
                type="submit" 
                disabled={loading} 
                className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-lg transition-colors mt-4"
              >
                {loading ? "Saving..." : "Save Entry"}
              </button>
            </form>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="xl:col-span-3">
          <div className="card">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <h2 className="text-xl font-bold">Transaction History</h2>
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
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-red-50/50 p-4 rounded-lg border border-red-100">
                  <p className="text-xs text-gray-500 font-medium mb-1">Total Invoices/Withdrawals (We Owe +)</p>
                  <p className="text-lg font-bold text-red-600">{totalFilteredInvoice.toLocaleString('en-PK')} RS</p>
                </div>
                <div className="bg-green-50/50 p-4 rounded-lg border border-green-100">
                  <p className="text-xs text-gray-500 font-medium mb-1">Total Payments/Deposits (We Paid -)</p>
                  <p className="text-lg font-bold text-green-600">{totalFilteredPayment.toLocaleString('en-PK')} RS</p>
                </div>
              </div>
            )}
            
            <div className="overflow-x-auto">
              <table className="table-container">
                <thead>
                  <tr className="bg-purple-50">
                    <th className="text-purple-900">Date</th>
                    <th className="text-purple-900">Description</th>
                    <th className="text-right text-purple-900">Invoice / Withdraw (+)</th>
                    <th className="text-right text-purple-900">Payment / Deposit (-)</th>
                    <th className="text-right text-purple-900 bg-purple-100/50">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLedger.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center text-gray-500 py-8">
                        No transactions recorded yet for this period.
                      </td>
                    </tr>
                  ) : (
                    filteredLedger.map((entry) => (
                      <tr key={entry.id}>
                        <td className="whitespace-nowrap font-mono text-sm text-gray-600">
                          {new Date(entry.date).toLocaleDateString('en-GB', {
                            day: '2-digit', month: 'short', year: 'numeric'
                          })}
                        </td>
                        <td className="font-bold text-gray-800">
                          {entry.description}
                        </td>
                        <td className="text-right font-bold text-red-600 font-mono">
                          {entry.invoiceAmount > 0 ? entry.invoiceAmount.toLocaleString('en-PK') : '-'}
                        </td>
                        <td className="text-right font-bold text-green-600 font-mono">
                          {entry.paymentAmount > 0 ? entry.paymentAmount.toLocaleString('en-PK') : '-'}
                        </td>
                        <td className="text-right font-bold bg-purple-50/30 font-mono">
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
