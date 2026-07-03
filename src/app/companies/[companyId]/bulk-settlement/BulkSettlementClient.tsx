"use client";

import { useState, useMemo, Fragment } from "react";
import { submitBulkDailySheets } from "@/app/transactions/actions";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

interface BankAccount {
  id: string;
  name: string;
}

interface Booker {
  id: string;
  name: string;
}

interface RowState {
  bookerId: string;
  isExternal?: boolean;
  bookerName: string;
  totalCash: string;
  deposits: Record<string, string[]>; // bankId -> list of amounts
  noteCounts: {
    "5000": string;
    "1000": string;
    "500": string;
    "100": string;
    "50": string;
    "20": string;
    "10": string;
  };
  takenCounts?: {
    "5000": string;
    "1000": string;
    "500": string;
    "100": string;
    "50": string;
    "20": string;
    "10": string;
  };
  takenReason?: string;
  inUseAmount: string;
  inUseName: string;
  previousAmount: string;
}

export default function BulkSettlementClient({ 
  companyId, 
  companyName,
  bookers, 
  bankAccounts,
  previousSheets = [],
  previousSettlementRecords = []
}: { 
  companyId: string, 
  companyName: string,
  bookers: Booker[], 
  bankAccounts: BankAccount[],
  previousSheets?: any[],
  previousSettlementRecords?: any[]
}) {
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [activeTab, setActiveTab] = useState<"new" | "history">("new");
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  const [globalTakenCounts, setGlobalTakenCounts] = useState({
    "5000": "", "1000": "", "500": "", "100": "", "50": "", "20": "", "10": ""
  });
  const [globalTakenAmountInput, setGlobalTakenAmountInput] = useState("");
  const [globalTakenReason, setGlobalTakenReason] = useState("");
  const [showGlobalPopup, setShowGlobalPopup] = useState(false);
  
  const [rows, setRows] = useState<RowState[]>(() => {
    return bookers.map(b => ({
      bookerId: b.id,
      bookerName: b.name,
      totalCash: "",
      deposits: bankAccounts.reduce((acc, bank) => ({ ...acc, [bank.id]: [""] }), {}),
      noteCounts: {
        "5000": "", "1000": "", "500": "", "100": "", "50": "", "20": "", "10": ""
      },
      inUseAmount: "",
      inUseName: "",
      previousAmount: ""
    }));
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [selectedCashBankId, setSelectedCashBankId] = useState(bankAccounts[0]?.id || "");

  const handleAddExternalSource = () => {
    setRows(prev => [
      ...prev,
      {
        bookerId: "ext-" + Date.now(),
        isExternal: true,
        bookerName: "External Source",
        totalCash: "",
        deposits: bankAccounts.reduce((acc, bank) => ({ ...acc, [bank.id]: [""] }), {}),
        noteCounts: {
          "5000": "", "1000": "", "500": "", "100": "", "50": "", "20": "", "10": ""
        },
        inUseAmount: "",
        inUseName: "",
        previousAmount: ""
      }
    ]);
  };

  // Group sheets by date
  const groupedSettlements = useMemo(() => {
    const groups: Record<string, any[]> = {};
    previousSheets.forEach(sheet => {
      const dateKey = new Date(sheet.date).toISOString().split("T")[0];
      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(sheet);
    });
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [previousSheets]);

  const generateBulkPDF = (dateStr: string, sheetsForDate: any[]) => {
    try {
      const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
      });

      // Company and Report title
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(16);
      doc.setTextColor(15, 23, 42); // slate-900
      doc.text(companyName.toUpperCase(), 14, 20);

      doc.setFont("Helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text("Bulk Daily Settlement Report", 14, 25);

      doc.setFont("Helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`Settlement Date: ${dateStr}`, 14, 32);

      doc.setFont("Helvetica", "normal");
      doc.setFontSize(8);
      doc.text(`Generated: ${new Date().toISOString().replace("T", " ").slice(0, 16)}`, 230, 20);

      // Divider line
      doc.setDrawColor(226, 232, 240); // slate-200
      doc.line(14, 35, 282, 35);

      // Build dynamic column descriptors list for this specific date
      const colsList: { bankId: string; name: string; index: number; maxCols: number }[] = [];
      bankAccounts.forEach(bank => {
        const maxCols = Math.max(
          1,
          ...sheetsForDate.map(s => s.transactions.filter((t: any) => t.bankAccountId === bank.id).length)
        );
        for (let i = 0; i < maxCols; i++) {
          colsList.push({
            bankId: bank.id,
            name: bank.name,
            index: i,
            maxCols
          });
        }
      });

      // Table columns: Booker Name, Total Cash, Prev Amt, [Bank columns], In Use Amt, In Use Name, Expected Cash, Physical Value, Balance
      const headers = [
        "VAN / BOOKER",
        "TOTAL CASH",
        "PREV AMT",
        ...colsList.map(col => `${col.name.toUpperCase()}${col.maxCols > 1 ? ` TRANSACTION ${col.index + 1}` : ""}`),
        "IN USE AMT",
        "IN USE NAME",
        "EXPECTED CASH",
        "PHYSICAL VAL",
        "BALANCE"
      ];

      // Build rows
      let totalCashSum = 0;
      let prevAmtSum = 0;
      let inUseSum = 0;
      let expectedSum = 0;
      let physicalSum = 0;
      let balanceSum = 0;
      const bankSums: Record<string, number> = {};

      const bodyRows = sheetsForDate.map(sheet => {
        const totalCash = sheet.totalCash || 0;
        const prevAmt = sheet.previousAmount || 0;
        const inUseAmt = sheet.inUseAmount || 0;
        const inUseName = sheet.inUseName || "";

        // Calculate expected cash
        const sumDeposits = sheet.transactions.reduce((sum: number, tx: any) => sum + tx.amount, 0);
        const expectedCash = (totalCash + prevAmt) - sumDeposits - inUseAmt;

        // Physical value from cash breakdown notes
        let physicalVal = 0;
        if (sheet.cashBreakdown) {
          physicalVal = 
            ((sheet.cashBreakdown.note5000 || 0) - (sheet.cashBreakdown.takenNote5000 || 0)) * 5000 +
            ((sheet.cashBreakdown.note1000 || 0) - (sheet.cashBreakdown.takenNote1000 || 0)) * 1000 +
            ((sheet.cashBreakdown.note500 || 0) - (sheet.cashBreakdown.takenNote500 || 0)) * 500 +
            ((sheet.cashBreakdown.note100 || 0) - (sheet.cashBreakdown.takenNote100 || 0)) * 100 +
            ((sheet.cashBreakdown.note50 || 0) - (sheet.cashBreakdown.takenNote50 || 0)) * 50 +
            ((sheet.cashBreakdown.note20 || 0) - (sheet.cashBreakdown.takenNote20 || 0)) * 20 +
            ((sheet.cashBreakdown.note10 || 0) - (sheet.cashBreakdown.takenNote10 || 0)) * 10;
        }

        const balance = physicalVal - expectedCash;

        totalCashSum += totalCash;
        prevAmtSum += prevAmt;
        inUseSum += inUseAmt;
        expectedSum += expectedCash;
        physicalSum += physicalVal;
        balanceSum += balance;

        const bankCells = colsList.map(col => {
          const bankTxs = sheet.transactions.filter((tx: any) => tx.bankAccountId === col.bankId);
          const tx = bankTxs[col.index];
          const amt = tx ? (tx.amount || 0) : 0;
          const key = `${col.bankId}-${col.index}`;
          bankSums[key] = (bankSums[key] || 0) + amt;
          return amt > 0 ? amt.toLocaleString() : "-";
        });

        return [
          sheet.externalSource || sheet.orderBooker?.name || "Unknown",
          totalCash > 0 ? totalCash.toLocaleString() : "-",
          prevAmt > 0 ? prevAmt.toLocaleString() : "-",
          ...bankCells,
          inUseAmt > 0 ? inUseAmt.toLocaleString() : "-",
          inUseName,
          expectedCash.toLocaleString(),
          physicalVal > 0 ? physicalVal.toLocaleString() : "-",
          balance === 0 ? "0" : (balance > 0 ? "+" : "") + balance.toLocaleString()
        ];
      });

      const totalsRow = [
        "GRAND TOTALS",
        totalCashSum.toLocaleString(),
        prevAmtSum > 0 ? prevAmtSum.toLocaleString() : "-",
        ...colsList.map(col => {
          const key = `${col.bankId}-${col.index}`;
          const sum = bankSums[key] || 0;
          return sum > 0 ? sum.toLocaleString() : "-";
        }),
        inUseSum > 0 ? inUseSum.toLocaleString() : "-",
        "",
        expectedSum.toLocaleString(),
        physicalSum > 0 ? physicalSum.toLocaleString() : "-",
        (balanceSum > 0 ? "+" : "") + balanceSum.toLocaleString()
      ];

      bodyRows.push(totalsRow);

      autoTable(doc, {
        startY: 40,
        head: [headers],
        body: bodyRows,
        theme: "striped",
        headStyles: {
          fillColor: [15, 23, 42], // slate-900
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 8,
        },
        bodyStyles: {
          fontSize: 7.5,
          textColor: [51, 65, 85], // slate-700
        },
        didParseCell: function(data) {
          if (data.row.index === bodyRows.length - 1) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.fillColor = [241, 245, 249]; // slate-100
          }
        },
        styles: {
          valign: "middle",
          overflow: "linebreak",
        },
      });

      doc.save(`bulk-settlement_${companyName.toLowerCase().replace(/\s+/g, "_")}_${dateStr}.pdf`);
    } catch (err) {
      console.error(err);
      alert("An error occurred while generating the PDF.");
    }
  };

  // Generate list of columns dynamically based on max deposits for each bank
  const columnsList: { bankId: string; name: string; index: number; maxCols: number }[] = [];
  bankAccounts.forEach(bank => {
    const maxCols = Math.max(1, ...rows.map(r => r.deposits[bank.id]?.length || 1));
    for (let i = 0; i < maxCols; i++) {
      columnsList.push({
        bankId: bank.id,
        name: bank.name,
        index: i,
        maxCols
      });
    }
  });

  const handleRowChange = (index: number, field: string, value: string, subField?: string) => {
    setRows(prev => prev.map((row, rIdx) => {
      if (rIdx !== index) return row;
      if (subField) {
        return {
          ...row,
          [field]: {
            ...(row as any)[field],
            [subField]: value
          }
        };
      } else {
        return {
          ...row,
          [field]: value
        };
      }
    }));
  };

  // Column-based deposits logic handles all adding/removing inline without a modal

  const calculateRowDetails = (row: RowState) => {
    const totalCash = parseFloat(row.totalCash) || 0;
    const previousAmount = parseFloat(row.previousAmount) || 0;
    
    // Sum deposits from all banks (including multiple deposits per bank)
    const sumDeposits = Object.values(row.deposits).reduce((acc, val) => {
      if (Array.isArray(val)) {
        return acc + val.reduce((bAcc, v) => bAcc + (parseFloat(v) || 0), 0);
      }
      return acc + (parseFloat(val as any) || 0);
    }, 0);
    
    const inUseAmount = parseFloat(row.inUseAmount) || 0;
    
    const takenValue = 0;
      
    const notesValue = 
      (parseInt(row.noteCounts["5000"]) || 0) * 5000 +
      (parseInt(row.noteCounts["1000"]) || 0) * 1000 +
      (parseInt(row.noteCounts["500"]) || 0) * 500 +
      (parseInt(row.noteCounts["100"]) || 0) * 100 +
      (parseInt(row.noteCounts["50"]) || 0) * 50 +
      (parseInt(row.noteCounts["20"]) || 0) * 20 +
      (parseInt(row.noteCounts["10"]) || 0) * 10;
      
    const expectedCash = (totalCash + previousAmount) - sumDeposits - inUseAmount;
    const balanceAmount = notesValue - expectedCash;
    
    return { expectedCash, notesValue, takenValue, balanceAmount, inUseAmount, sumDeposits, previousAmount };
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError("");
    setSuccess(false);

    // Only submit rows where total cash has been interacted with
    const validRows = rows.filter(r => parseFloat(r.totalCash) > 0);
    
    if (validRows.length === 0) {
      setError("Please enter data for at least one booker.");
      setLoading(false);
      return;
    }

    const payload = validRows.map(r => {
      // Flatten all deposits into a list of { bankId, amount }
      const deps: { bankId: string, amount: number }[] = [];
      Object.entries(r.deposits).forEach(([bankId, list]) => {
        const arrayList = Array.isArray(list) ? list : [list];
        arrayList.forEach(val => {
          const amt = parseFloat(val) || 0;
          if (amt > 0) {
            deps.push({ bankId, amount: amt });
          }
        });
      });
        
      const counts = {
        "5000": parseInt(r.noteCounts["5000"]) || 0,
        "1000": parseInt(r.noteCounts["1000"]) || 0,
        "500": parseInt(r.noteCounts["500"]) || 0,
        "100": parseInt(r.noteCounts["100"]) || 0,
        "50": parseInt(r.noteCounts["50"]) || 0,
        "20": parseInt(r.noteCounts["20"]) || 0,
        "10": parseInt(r.noteCounts["10"]) || 0,
      };

      return {
        bookerId: r.bookerId,
        totalCash: parseFloat(r.totalCash) || 0,
        deposits: deps,
        noteCounts: counts,
        inUseAmount: parseFloat(r.inUseAmount) || 0,
        inUseName: r.inUseName.trim(),
        previousAmount: parseFloat(r.previousAmount) || 0
      };
    });

    const globalCountsParsed = {
      "5000": parseInt(globalTakenCounts["5000"]) || 0,
      "1000": parseInt(globalTakenCounts["1000"]) || 0,
      "500": parseInt(globalTakenCounts["500"]) || 0,
      "100": parseInt(globalTakenCounts["100"]) || 0,
      "50": parseInt(globalTakenCounts["50"]) || 0,
      "20": parseInt(globalTakenCounts["20"]) || 0,
      "10": parseInt(globalTakenCounts["10"]) || 0,
    };

    const result = await submitBulkDailySheets(companyId, date, payload, selectedCashBankId, globalCountsParsed, globalTakenReason);
    
    if (result.error) {
      setError(result.error);
    } else {
      setSuccess(true);
      setRows(bookers.map(b => ({
        bookerId: b.id,
        bookerName: b.name,
        totalCash: "",
        deposits: bankAccounts.reduce((acc, bank) => ({ ...acc, [bank.id]: [""] }), {}),
        noteCounts: {
          "5000": "", "1000": "", "500": "", "100": "", "50": "", "20": "", "10": ""
        },
        inUseAmount: "",
        inUseName: "",
        previousAmount: ""
      })));
      setGlobalTakenCounts({
        "5000": "", "1000": "", "500": "", "100": "", "50": "", "20": "", "10": ""
      });
      setGlobalTakenAmountInput("");
      setGlobalTakenReason("");
      setShowGlobalPopup(false);
    }
    setLoading(false);
  };

  // Calculate row details and grand totals before rendering JSX to prevent render-phase side effects
  const rowCalculations = rows.map(row => {
    const details = calculateRowDetails(row);
    const hasInput = parseFloat(row.totalCash) > 0 || 
                     parseFloat(row.previousAmount) > 0 || 
                     row.isExternal || 
                     Object.values(row.deposits).some(list => list.some(v => parseFloat(v) > 0)) || 
                     Object.values(row.noteCounts).some(v => parseInt(v) > 0);
    return { row, details, hasInput };
  });

  let grandTotalCash = 0;
  let grandPreviousAmount = 0;
  let grandInUse = 0;
  let grandExpectedCash = 0;
  let grandTotalNotes = 0;
  let grandTotalTaken = 0;
  let grandBalance = 0;
  const grandDeposits: Record<string, number> = {};
  const grandDenominations = {
    "5000": 0, "1000": 0, "500": 0, "100": 0, "50": 0, "20": 0, "10": 0
  };

  rowCalculations.forEach(({ row, details, hasInput }) => {
    if (hasInput) {
      grandTotalCash += parseFloat(row.totalCash) || 0;
      grandPreviousAmount += details.previousAmount;
      grandInUse += details.inUseAmount;
      grandExpectedCash += details.expectedCash;
      grandTotalNotes += details.notesValue;
      
      columnsList.forEach(col => {
        const val = row.deposits[col.bankId] || [""];
        const amount = parseFloat(val[col.index]) || 0;
        const key = `${col.bankId}-${col.index}`;
        grandDeposits[key] = (grandDeposits[key] || 0) + amount;
      });

      (["5000", "1000", "500", "100", "50", "20", "10"] as const).forEach(d => {
        grandDenominations[d] += parseInt(row.noteCounts[d]) || 0;
      });
    }
  });

  // Calculate GLOBAL taken cash
  const globalTakenValue = 
    (parseInt(globalTakenCounts["5000"]) || 0) * 5000 +
    (parseInt(globalTakenCounts["1000"]) || 0) * 1000 +
    (parseInt(globalTakenCounts["500"]) || 0) * 500 +
    (parseInt(globalTakenCounts["100"]) || 0) * 100 +
    (parseInt(globalTakenCounts["50"]) || 0) * 50 +
    (parseInt(globalTakenCounts["20"]) || 0) * 20 +
    (parseInt(globalTakenCounts["10"]) || 0) * 10;

  const netPhysicalCash = grandTotalNotes - globalTakenValue;

  const totalDeposits = Object.values(grandDeposits).reduce((sum, v) => sum + v, 0);
  // Balance is calculated based on gross total notes. Taken cash does not cause a shortage.
  grandBalance = grandTotalNotes + grandInUse + totalDeposits - grandExpectedCash;

  return (
    <div className="space-y-4">
      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("new")}
          className={`py-2.5 px-6 font-bold text-sm border-b-2 transition-colors cursor-pointer ${
            activeTab === "new"
              ? "border-slate-800 text-slate-800"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          ➕ New Daily Settlement
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={`py-2.5 px-6 font-bold text-sm border-b-2 transition-colors cursor-pointer ${
            activeTab === "history"
              ? "border-slate-800 text-slate-800"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          📅 Settlement History ({groupedSettlements.length})
        </button>
      </div>

      {error && <div className="bg-red-50 text-red-600 p-4 rounded-lg font-medium">{error}</div>}
      {success && <div className="bg-green-50 text-green-700 p-4 rounded-lg font-bold">Successfully submitted daily sheets!</div>}

      {activeTab === "new" ? (
        <div className="card !p-0 overflow-hidden border border-slate-300 shadow-xl bg-white">
          <div className="p-4 bg-slate-50 border-b border-slate-300 flex justify-between items-center">
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-2">
                <label className="font-bold text-sm text-slate-700">Settlement Date:</label>
                <input 
                  type="date" 
                  value={date} 
                  onChange={e => setDate(e.target.value)}
                  className="input-field py-1 text-sm bg-white border border-slate-300 rounded shadow-sm outline-none"
                />
              </div>

              {bankAccounts.length > 0 && (
                <div className="flex items-center gap-2">
                  <label className="font-bold text-sm text-slate-700">Deposit Physical Cash To:</label>
                  <select 
                    value={selectedCashBankId}
                    onChange={e => setSelectedCashBankId(e.target.value)}
                    className="input-field py-1.5 px-3 text-sm bg-white border border-slate-300 rounded shadow-sm outline-none font-bold uppercase cursor-pointer"
                  >
                    {bankAccounts.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              )}
              
              <button
                type="button"
                onClick={handleAddExternalSource}
                className="btn-primary py-1.5 px-4 text-sm whitespace-nowrap bg-indigo-600 hover:bg-indigo-700 font-bold"
              >
                + Add External Source
              </button>
            </div>
            <button 
              type="button"
              onClick={handleSubmit} 
              disabled={loading}
              className="btn-primary py-2 px-8 font-bold shadow-md cursor-pointer"
            >
              {loading ? "Submitting..." : "Submit All Sheets"}
            </button>
          </div>

          <div className="overflow-x-auto pb-4">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-800 text-white">
                  <th className="p-2 border border-slate-600 text-left whitespace-nowrap sticky left-0 z-10 bg-slate-800">VAN / BOOKER</th>
                  <th className="p-2 border border-slate-600">TOTAL CASH</th>
                  <th className="p-2 border border-slate-600 text-yellow-200">PREV AMT</th>
                  {columnsList.map(col => (
                    <th key={`${col.bankId}-${col.index}`} className="p-2 border border-slate-600 text-xs">
                      {col.name.toUpperCase()}{col.maxCols > 1 ? ` TRANSACTION ${col.index + 1}` : ""}
                    </th>
                  ))}
                  <th className="p-2 border border-slate-600 text-orange-200">IN USE AMT</th>
                  <th className="p-2 border border-slate-600 text-orange-200">IN USE NAME</th>
                  <th className="p-2 border border-slate-600 bg-blue-900 text-blue-100">EXPECTED CASH</th>
                  <th className="p-2 border border-slate-600">5000</th>
                  <th className="p-2 border border-slate-600">1000</th>
                  <th className="p-2 border border-slate-600">500</th>
                  <th className="p-2 border border-slate-600">100</th>
                  <th className="p-2 border border-slate-600">50</th>
                  <th className="p-2 border border-slate-600">20</th>
                  <th className="p-2 border border-slate-600">10</th>
                  <th className="p-2 border border-slate-600 bg-slate-700">PHYSICAL VAL</th>
                  <th className="p-2 border border-slate-600 bg-slate-700">BALANCE</th>
                </tr>
              </thead>
              <tbody>
                {rowCalculations.map(({ row, details, hasInput }, index) => {
                  const { expectedCash, notesValue, balanceAmount, inUseAmount, sumDeposits, previousAmount } = details;

                  return (
                    <tr key={row.bookerId} className="hover:bg-slate-50 transition-colors">
                      <td className="p-0 border border-slate-300 font-bold whitespace-nowrap sticky left-0 bg-white z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                        {row.isExternal ? (
                          <input
                            type="text"
                            value={row.bookerName}
                            onChange={e => handleRowChange(index, 'bookerName', e.target.value)}
                            className="w-full h-full p-2 outline-none focus:bg-indigo-50 font-bold bg-transparent text-indigo-700 placeholder-indigo-300"
                            placeholder="Enter Source Name"
                          />
                        ) : (
                          <div className="p-2">{row.bookerName}</div>
                        )}
                      </td>
                      <td className="p-0 border border-slate-300 min-w-[100px]">
                        <input 
                          type="number" 
                          value={row.totalCash}
                          onChange={e => handleRowChange(index, 'totalCash', e.target.value)}
                          className="w-full h-full p-2 outline-none focus:bg-blue-50 text-right font-bold bg-transparent placeholder-slate-300 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]"
                          placeholder="-"
                        />
                      </td>
                      <td className="p-0 border border-slate-300 min-w-[100px] bg-yellow-50/20">
                        <input 
                          type="number" 
                          value={row.previousAmount}
                          onChange={e => handleRowChange(index, 'previousAmount', e.target.value)}
                          className="w-full h-full p-2 outline-none focus:bg-yellow-100/50 text-right font-bold text-slate-800 bg-transparent placeholder-slate-300 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]"
                          placeholder="-"
                        />
                      </td>
                      {columnsList.map((col) => {
                        const depositList = row.deposits[col.bankId] || [""];
                        const value = depositList[col.index] ?? "";
                        const isLast = col.index === depositList.length - 1;
                        
                        return (
                          <td key={`${col.bankId}-${col.index}`} className="p-0 border border-slate-300 min-w-[100px] relative group/cell">
                            <div className="flex items-center w-full h-full relative bg-white">
                              <input 
                                type="number" 
                                value={value}
                                onChange={e => {
                                  const val = e.target.value;
                                  setRows(prev => prev.map((r, rIdx) => {
                                    if (rIdx !== index) return r;
                                    const current = [...(r.deposits[col.bankId] || [""])];
                                    current[col.index] = val;
                                    return {
                                      ...r,
                                      deposits: {
                                        ...r.deposits,
                                        [col.bankId]: current
                                      }
                                    };
                                  }));
                                }}
                                className="w-full h-full p-2 outline-none focus:bg-blue-50 text-right text-gray-700 bg-transparent placeholder-slate-300 pr-8 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]"
                                placeholder="-"
                              />
                              <div className="absolute right-1 flex items-center gap-0.5">
                                {isLast && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRows(prev => prev.map((r, rIdx) => {
                                        if (rIdx !== index) return r;
                                        const current = [...(r.deposits[col.bankId] || [""])];
                                        current.push("");
                                        return {
                                          ...r,
                                          deposits: {
                                            ...r.deposits,
                                            [col.bankId]: current
                                          }
                                        };
                                      }));
                                    }}
                                    className="text-purple-600 hover:text-purple-800 hover:scale-115 text-[10px] p-0.5 transition-transform cursor-pointer font-bold"
                                    title="Add new column for this bank"
                                  >
                                    ➕
                                  </button>
                                )}
                                {col.index > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRows(prev => prev.map((r, rIdx) => {
                                        if (rIdx !== index) return r;
                                        const current = [...(r.deposits[col.bankId] || [""])];
                                        current.splice(col.index, 1);
                                        if (current.length === 0) current.push("");
                                        return {
                                          ...r,
                                          deposits: {
                                            ...r.deposits,
                                            [col.bankId]: current
                                          }
                                        };
                                      }));
                                    }}
                                    className="text-red-500 hover:text-red-700 text-xs p-0.5 cursor-pointer font-bold leading-none"
                                    title="Remove transaction"
                                  >
                                    &times;
                                  </button>
                                )}
                              </div>
                            </div>
                          </td>
                        );
                      })}
                      <td className="p-0 border border-slate-300 bg-orange-50/50 min-w-[90px]">
                        <input 
                          type="number" 
                          value={row.inUseAmount}
                          onChange={e => handleRowChange(index, 'inUseAmount', e.target.value)}
                          className="w-full h-full p-2 outline-none focus:bg-orange-100 text-right font-bold text-orange-700 bg-transparent placeholder-slate-300 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]"
                          placeholder="-"
                        />
                      </td>
                      <td className="p-0 border border-slate-300 bg-orange-50/50 min-w-[100px]">
                        <input 
                          type="text" 
                          value={row.inUseName}
                          onChange={e => handleRowChange(index, 'inUseName', e.target.value)}
                          className="w-full h-full p-2 outline-none focus:bg-orange-100 text-center font-medium bg-transparent placeholder-slate-300"
                          placeholder="e.g. Ali"
                        />
                      </td>
                      <td className="p-2 border border-slate-300 text-right font-bold bg-blue-50 text-blue-900 min-w-[90px]">
                        {hasInput ? expectedCash.toLocaleString() : "-"}
                      </td>
                      {["5000", "1000", "500", "100", "50", "20", "10"].map(denom => {
                        return (
                          <td key={denom} className="p-0 border border-slate-300 bg-yellow-50/30 min-w-[60px] relative">
                            <input 
                              type="number" 
                              value={row.noteCounts[denom as keyof typeof row.noteCounts]}
                              onChange={e => handleRowChange(index, 'noteCounts', e.target.value, denom)}
                              className="w-full h-full p-2 outline-none focus:bg-blue-50 text-center font-mono text-xs bg-transparent placeholder-slate-300 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]"
                              placeholder="-"
                            />
                          </td>
                        );
                      })}
                      
                      <td className="p-2 border border-slate-300 text-right font-bold bg-slate-50 text-slate-700">
                        {hasInput ? details.notesValue.toLocaleString() : "-"}
                      </td>
                      <td className={`p-2 border border-slate-300 text-right font-bold ${hasInput ? (balanceAmount >= 0 ? 'text-green-600 bg-green-50 shadow-[inset_0_0_0_2px_rgba(34,197,94,0.5)]' : 'text-red-600 bg-red-50 shadow-[inset_0_0_0_2px_rgba(239,68,68,0.5)]') : 'text-slate-400 bg-slate-50'}`}>
                        {hasInput ? (balanceAmount > 0 ? "+" + balanceAmount.toLocaleString() : balanceAmount.toLocaleString()) : "-"}
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={16 + bankAccounts.length} className="p-8 text-center text-gray-500 italic">
                      No order bookers available.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr className="bg-slate-200 font-bold border-t-2 border-slate-400">
                  <td className="p-2 border border-slate-300 sticky left-0 bg-slate-200 z-10 text-right uppercase text-xs text-slate-600">Grand Totals</td>
                  <td className="p-2 border border-slate-300 text-right text-lg text-slate-800">{grandTotalCash.toLocaleString()}</td>
                  <td className="p-2 border border-slate-300 text-right text-lg text-yellow-800 bg-yellow-100/50">{grandPreviousAmount > 0 ? grandPreviousAmount.toLocaleString() : ""}</td>
                  {columnsList.map(col => {
                    const key = `${col.bankId}-${col.index}`;
                    const sum = grandDeposits[key] || 0;
                    return (
                      <td key={`${col.bankId}-${col.index}`} className="p-2 border border-slate-300 text-right text-slate-700 bg-slate-100 font-bold">
                        {sum > 0 ? sum.toLocaleString() : ""}
                      </td>
                    );
                  })}
                  <td className="p-2 border border-slate-300 text-right text-lg text-orange-600">{grandInUse > 0 ? grandInUse.toLocaleString() : ""}</td>
                  <td className="p-2 border border-slate-300 bg-slate-200"></td>
                  <td className="p-2 border border-slate-300 text-right text-lg text-blue-900">{grandExpectedCash.toLocaleString()}</td>
                  {["5000", "1000", "500", "100", "50", "20", "10"].map(denom => {
                    const gross = grandDenominations[denom as keyof typeof grandDenominations];
                    return (
                      <td key={denom} className="p-2 border border-slate-300 text-center text-xs text-slate-600 bg-slate-100">
                        {gross > 0 ? gross : ""}
                      </td>
                    );
                  })}
                  <td className="p-0 border border-slate-300 bg-slate-200 align-top relative">
                    <div className="flex flex-col h-full w-full">
                      <div className="flex justify-between items-center p-2">
                        {grandTotalNotes > 0 && (
                          <button 
                            onClick={() => setShowGlobalPopup(!showGlobalPopup)}
                            className="py-1 px-2 text-[10px] font-bold uppercase transition-colors bg-slate-700 hover:bg-slate-800 text-white rounded"
                          >
                            Take Cash
                          </button>
                        )}
                        <span className="text-right text-lg font-bold text-slate-800">
                          {grandTotalNotes > 0 ? grandTotalNotes.toLocaleString() : ""}
                        </span>
                      </div>
                    </div>
                    
                    {showGlobalPopup && (
                      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                        <div className="bg-white border border-slate-300 shadow-2xl rounded-xl p-6 w-full max-w-md text-left animate-in fade-in zoom-in-95 duration-200">
                          <div className="flex justify-between items-center mb-5 pb-3 border-b border-slate-100">
                            <h3 className="font-extrabold text-slate-800 text-xl">Take Cash From Total</h3>
                            <button onClick={() => setShowGlobalPopup(false)} className="text-slate-400 hover:text-slate-700 font-bold text-2xl leading-none transition-colors">&times;</button>
                          </div>
                          
                          <div className="mb-5">
                            <label className="text-xs font-bold text-slate-600 uppercase mb-2 block">1. Total Taken Amount</label>
                            <input 
                              type="number"
                              value={globalTakenAmountInput}
                              onChange={e => setGlobalTakenAmountInput(e.target.value)}
                              className="w-full p-3 border border-slate-300 rounded-lg text-base outline-none font-bold text-red-600 focus:border-red-500 focus:ring-2 focus:ring-red-200 transition-all"
                              placeholder="0"
                            />
                          </div>

                          <div className="mb-5">
                            <label className="text-xs font-bold text-slate-600 uppercase mb-2 block">2. Reason / Source</label>
                            <input 
                              type="text"
                              value={globalTakenReason}
                              onChange={e => setGlobalTakenReason(e.target.value)}
                              className="w-full p-3 border border-slate-300 rounded-lg text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-200 transition-all"
                              placeholder="e.g. Deposit to bank, fuel..."
                            />
                          </div>
                          
                          <div className="mb-5">
                            <label className="text-xs font-bold text-slate-600 uppercase mb-2 block">3. Note Breakdown</label>
                            <div className="grid grid-cols-2 gap-x-6 gap-y-3 p-4 bg-slate-50 rounded-lg border border-slate-200">
                              {["5000", "1000", "500", "100", "50", "20", "10"].map(denom => {
                                const available = grandDenominations[denom as keyof typeof grandDenominations];
                                return (
                                  <div key={`global-taken-${denom}`} className="flex items-center gap-3">
                                    <label className="text-sm font-bold text-slate-600 w-10 text-right">{denom}</label>
                                    <div className="relative w-full">
                                      <input 
                                        type="number" 
                                        value={globalTakenCounts[denom as keyof typeof globalTakenCounts]}
                                        onChange={e => setGlobalTakenCounts(prev => ({ ...prev, [denom]: e.target.value }))}
                                        className={`w-full p-2 border rounded-md text-sm text-center outline-none transition-colors ${parseInt(globalTakenCounts[denom as keyof typeof globalTakenCounts]) > available ? 'border-red-500 bg-red-50 text-red-700' : 'border-slate-300 bg-white focus:border-red-500 focus:ring-2 focus:ring-red-200'}`}
                                        placeholder="0"
                                      />
                                      <span className="absolute -right-2 -top-2 text-[10px] font-bold text-slate-500 bg-slate-100 px-1 rounded shadow-sm leading-none">Max: {available}</span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                          
                          <div className="flex flex-col gap-2 border-t border-slate-200 pt-4 bg-slate-50 -mx-6 -mb-6 p-6 rounded-b-xl">
                            <div className="flex justify-between text-sm text-slate-600 font-medium">
                              <span>Gross Physical Notes:</span>
                              <span>{grandTotalNotes.toLocaleString()} RS</span>
                            </div>
                            <div className="flex justify-between text-base font-bold text-red-600">
                              <span>Taken Cash:</span>
                              <span>-{globalTakenValue.toLocaleString()} RS</span>
                            </div>
                            
                            {globalTakenAmountInput && parseFloat(globalTakenAmountInput) !== globalTakenValue && (
                              <div className="text-xs text-red-700 font-bold bg-red-100 border border-red-200 p-2 rounded-md mt-1 flex items-start gap-2">
                                <span>⚠️</span>
                                <span>The breakdown notes sum ({globalTakenValue}) doesn't match the entered Total Taken Amount ({globalTakenAmountInput}).</span>
                              </div>
                            )}

                            <div className="flex justify-between text-lg font-extrabold text-slate-900 mt-2 pt-2 border-t border-slate-200">
                              <span>Net Physical Cash:</span>
                              <span>{netPhysicalCash.toLocaleString()} RS</span>
                            </div>
                            
                            <button 
                              onClick={() => setShowGlobalPopup(false)}
                              className="w-full mt-4 bg-slate-800 hover:bg-slate-900 text-white font-bold py-3 rounded-lg transition-colors shadow-md"
                            >
                              Done
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </td>
                  <td className={`p-2 border border-slate-300 text-right text-lg font-bold ${grandBalance > 0 ? 'text-green-600' : grandBalance < 0 ? 'text-red-600' : 'text-slate-800'}`} rowSpan={globalTakenValue > 0 ? 3 : 1}>
                    {grandBalance > 0 ? '+' : ''}{grandBalance.toLocaleString()}
                  </td>
                </tr>
                {globalTakenValue > 0 && (
                  <tr className="bg-red-50 text-red-700 font-bold border-t border-slate-300">
                    <td className="p-2 border border-slate-300 sticky left-0 z-10 text-right uppercase text-xs bg-red-50">
                      Taken {globalTakenReason ? `(${globalTakenReason})` : ''}
                    </td>
                    <td className="p-2 border border-slate-300 bg-red-50/50" colSpan={5 + columnsList.length}></td>
                    {["5000", "1000", "500", "100", "50", "20", "10"].map(denom => {
                      const taken = parseInt(globalTakenCounts[denom as keyof typeof globalTakenCounts]) || 0;
                      return (
                        <td key={denom} className="p-2 border border-slate-300 text-center text-xs">
                          {taken > 0 ? `-${taken}` : ""}
                        </td>
                      );
                    })}
                    <td className="p-2 border border-slate-300 text-right text-lg">
                      -{globalTakenValue.toLocaleString()}
                    </td>
                  </tr>
                )}
                {globalTakenValue > 0 && (
                  <tr className="bg-slate-200 font-extrabold border-t border-slate-400">
                    <td className="p-2 border border-slate-300 sticky left-0 z-10 text-right uppercase text-sm text-slate-800 bg-slate-200">Net Physical</td>
                    <td className="p-2 border border-slate-300" colSpan={5 + columnsList.length}></td>
                    {["5000", "1000", "500", "100", "50", "20", "10"].map(denom => {
                      const gross = grandDenominations[denom as keyof typeof grandDenominations];
                      const taken = parseInt(globalTakenCounts[denom as keyof typeof globalTakenCounts]) || 0;
                      const net = gross - taken;
                      return (
                        <td key={denom} className="p-2 border border-slate-300 text-center text-xs text-slate-800">
                          {net > 0 ? net : ""}
                        </td>
                      );
                    })}
                    <td className="p-2 border border-slate-300 text-right text-xl text-slate-900 bg-slate-100">
                      {netPhysicalCash.toLocaleString()}
                    </td>
                  </tr>
                )}
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="card bg-white border border-slate-200 shadow-sm p-4">
            <h2 className="text-lg font-bold text-slate-800 mb-1">Previous Bulk Daily Settlements</h2>
            <p className="text-gray-500 text-sm">Download print-ready PDF reports or view granular details of past cash settlements.</p>
          </div>

          <div className="card !p-0 overflow-hidden border border-slate-200 shadow-lg bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="p-3 border border-slate-700 text-left w-48">SETTLEMENT DATE</th>
                    <th className="p-3 border border-slate-700 text-left">VANS SETTLED</th>
                    <th className="p-3 border border-slate-700 text-right w-44">TOTAL CASH COLLECTED</th>
                    <th className="p-3 border border-slate-700 text-center w-64">ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedSettlements.map(([dateStr, sheets]) => {
                    const totalCashCollected = sheets.reduce((sum, s) => sum + (s.totalCash || 0), 0);
                    const bookersNames = sheets.map(s => s.externalSource || s.orderBooker?.name || "Unknown").join(", ");
                    const isExpanded = expandedDate === dateStr;

                    const colsList: { bankId: string; name: string; index: number; maxCols: number }[] = [];
                    if (isExpanded) {
                      bankAccounts.forEach(bank => {
                        const maxCols = Math.max(
                          1,
                          ...sheets.map(s => s.transactions.filter((t: any) => t.bankAccountId === bank.id).length)
                        );
                        for (let i = 0; i < maxCols; i++) {
                          colsList.push({
                            bankId: bank.id,
                            name: bank.name,
                            index: i,
                            maxCols
                          });
                        }
                      });
                    }

                    return (
                      <Fragment key={dateStr}>
                        <tr className="hover:bg-slate-50 transition-colors border-b border-slate-200">
                          <td className="p-3 border border-slate-200 font-bold text-slate-700 font-mono">
                            {dateStr}
                          </td>
                          <td className="p-3 border border-slate-200 text-slate-600 font-medium truncate max-w-md">
                            {bookersNames}
                          </td>
                          <td className="p-3 border border-slate-200 text-right font-extrabold text-slate-800 font-mono">
                            {totalCashCollected.toLocaleString()} RS
                          </td>
                          <td className="p-3 border border-slate-200 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => generateBulkPDF(dateStr, sheets)}
                                className="bg-green-600 hover:bg-green-700 text-white font-bold text-xs px-3 py-1.5 rounded flex items-center gap-1 shadow-sm transition-colors cursor-pointer"
                              >
                                📥 PDF
                              </button>
                              <button
                                type="button"
                                onClick={() => setExpandedDate(isExpanded ? null : dateStr)}
                                className="bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 font-bold text-xs px-3 py-1.5 rounded transition-colors cursor-pointer"
                              >
                                {isExpanded ? "▲ Hide Details" : "▼ View Details"}
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr>
                            <td colSpan={4} className="bg-slate-50/50 p-4 border border-slate-200">
                              <div className="border border-slate-200 rounded-lg shadow-sm bg-white overflow-hidden">
                                <div className="p-3 bg-slate-100 border-b border-slate-200 flex justify-between items-center">
                                  <span className="text-xs font-bold text-slate-700 uppercase">Settlement Details for {dateStr}</span>
                                  <span className="text-xs font-bold text-slate-500 font-mono">{sheets.length} sheets</span>
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="w-full text-xs border-collapse">
                                    <thead>
                                      <tr className="bg-slate-700 text-white">
                                        <th className="p-2 border border-slate-600 text-left">VAN / BOOKER</th>
                                        <th className="p-2 border border-slate-600 text-right">TOTAL CASH</th>
                                        <th className="p-2 border border-slate-600 text-right">PREV AMT</th>
                                        {colsList.map(col => (
                                          <th key={`${col.bankId}-${col.index}`} className="p-2 border border-slate-600 text-right">
                                            {col.name.toUpperCase()}{col.maxCols > 1 ? ` TRANSACTION ${col.index + 1}` : ""}
                                          </th>
                                        ))}
                                        <th className="p-2 border border-slate-600 text-right">IN USE AMT</th>
                                        <th className="p-2 border border-slate-600 text-left">IN USE NAME</th>
                                        <th className="p-2 border border-slate-600 text-right">EXPECTED</th>
                                        <th className="p-2 border border-slate-600 text-right">PHYSICAL</th>
                                        <th className="p-2 border border-slate-600 text-right">BALANCE</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {sheets.map(sheet => {
                                        const sheetSumDeposits = sheet.transactions.reduce((sum: number, tx: any) => sum + (tx.amount || 0), 0);
                                        const sheetExpected = (sheet.totalCash + (sheet.previousAmount || 0)) - sheetSumDeposits - (sheet.inUseAmount || 0);
                                        let sheetPhysical = 0;
                                        if (sheet.cashBreakdown) {
                                          sheetPhysical = 
                                            (sheet.cashBreakdown.note5000 || 0) * 5000 +
                                            (sheet.cashBreakdown.note1000 || 0) * 1000 +
                                            (sheet.cashBreakdown.note500 || 0) * 500 +
                                            (sheet.cashBreakdown.note100 || 0) * 100 +
                                            (sheet.cashBreakdown.note50 || 0) * 50 +
                                            (sheet.cashBreakdown.note20 || 0) * 20 +
                                            (sheet.cashBreakdown.note10 || 0) * 10;
                                        }
                                        const sheetBalance = sheetPhysical - sheetExpected;

                                        return (
                                          <tr key={sheet.id} className="hover:bg-slate-50 transition-colors border-b border-slate-200">
                                            <td className="p-2 border border-slate-200 font-bold text-slate-700">{sheet.externalSource || sheet.orderBooker?.name || "Unknown"}</td>
                                            <td className="p-2 border border-slate-200 text-right font-semibold">{sheet.totalCash.toLocaleString()}</td>
                                            <td className="p-2 border border-slate-200 text-right">{sheet.previousAmount > 0 ? sheet.previousAmount.toLocaleString() : "-"}</td>
                                            {colsList.map(col => {
                                              const bankTxs = sheet.transactions.filter((tx: any) => tx.bankAccountId === col.bankId);
                                              const tx = bankTxs[col.index];
                                              const amt = tx ? (tx.amount || 0) : 0;
                                              return (
                                                <td key={`${col.bankId}-${col.index}`} className="p-2 border border-slate-200 text-right font-medium">
                                                  {amt > 0 ? amt.toLocaleString() : "-"}
                                                </td>
                                              );
                                            })}
                                            <td className="p-2 border border-slate-200 text-right font-bold text-orange-700">{sheet.inUseAmount > 0 ? sheet.inUseAmount.toLocaleString() : "-"}</td>
                                            <td className="p-2 border border-slate-200 text-slate-600 font-medium">{sheet.inUseName || "-"}</td>
                                            <td className="p-2 border border-slate-200 text-right font-bold text-blue-900 bg-blue-50/50">{sheetExpected.toLocaleString()}</td>
                                            <td className="p-2 border border-slate-200 text-right font-bold text-green-700 bg-green-50/25">{sheetPhysical > 0 ? sheetPhysical.toLocaleString() : "-"}</td>
                                            <td className={`p-2 border border-slate-200 text-right font-bold ${sheetBalance === 0 ? "text-slate-700" : sheetBalance > 0 ? "text-green-600 bg-green-50/50" : "text-red-600 bg-red-50/50"}`}>
                                              {sheetBalance === 0 ? "0" : (sheetBalance > 0 ? "+" : "") + sheetBalance.toLocaleString()}
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                    
                                    {/* Global Taken Cash Row */}
                                    {(() => {
                                      const record = previousSettlementRecords.find(r => r.date.startsWith(dateStr));
                                      if (!record) return null;
                                      
                                      const globalTakenValue = 
                                        (record.takenNote5000 || 0) * 5000 +
                                        (record.takenNote1000 || 0) * 1000 +
                                        (record.takenNote500 || 0) * 500 +
                                        (record.takenNote100 || 0) * 100 +
                                        (record.takenNote50 || 0) * 50 +
                                        (record.takenNote20 || 0) * 20 +
                                        (record.takenNote10 || 0) * 10;
                                        
                                      if (globalTakenValue === 0) return null;
                                      
                                      return (
                                        <tfoot>
                                          <tr className="bg-red-50/50 border-t-2 border-slate-300">
                                            <td colSpan={colsList.length + 5} className="p-2 border border-slate-200 text-right font-bold text-red-700 uppercase">
                                              Taken Cash (Global): {record.takenReason ? `"${record.takenReason}"` : ""}
                                            </td>
                                            <td className="p-2 border border-slate-200 text-right font-bold text-red-700">
                                              -{globalTakenValue.toLocaleString()}
                                            </td>
                                            <td className="p-2 border border-slate-200"></td>
                                          </tr>
                                        </tfoot>
                                      );
                                    })()}
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                  {groupedSettlements.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-12 text-center text-gray-500 italic font-medium">
                        No previous settlements recorded for this division.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
