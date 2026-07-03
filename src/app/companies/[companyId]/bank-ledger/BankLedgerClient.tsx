"use client";

import { useState, useEffect } from "react";
import { 
  getBankLedger, 
  moveBankTransactionToTomorrow, 
  createManualBankTransaction, 
  updateBankTransaction, 
  toggleBankTransactionVerification 
} from "@/app/transactions/actions";
import { exportToPDF } from "@/lib/pdfExport";

type BankAccount = { id: string; name: string; balance: number };
type Booker = { id: string; name: string };
type Transaction = { 
  id: string; type: string; source: string; amount: number; 
  status: string; isVerified?: boolean; verifiedAt?: string | null; date: Date; description: string | null; bookerId: string | null;
  orderBooker?: Booker;
};

export default function BankLedgerClient({ companyId, bankAccounts }: { companyId: string, bankAccounts: BankAccount[] }) {
  const [selectedBankId, setSelectedBankId] = useState(bankAccounts[0]?.id || "");
  const [selectedDate, setSelectedDate] = useState("ALL");
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [dateMode, setDateMode] = useState<"dropdown" | "range">("dropdown");
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  
  const [bookers, setBookers] = useState<Booker[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [openingBalance, setOpeningBalance] = useState(0);
  const [loading, setLoading] = useState(false);
  
  // Manual Entry State
  const [manualName, setManualName] = useState("");
  const [customSourceName, setCustomSourceName] = useState("");
  const [manualDeposit, setManualDeposit] = useState("");
  const [manualWithdrawal, setManualWithdrawal] = useState("");

  // Edit State
  const [editTx, setEditTx] = useState<Transaction | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [editType, setEditType] = useState<"DEPOSIT" | "WITHDRAWAL">("DEPOSIT");
  const [editDesc, setEditDesc] = useState("");
  const [editDate, setEditDate] = useState("");

  const fetchData = async () => {
    if (!selectedBankId) return;
    setLoading(true);
    const res = await getBankLedger(
      companyId, 
      selectedBankId, 
      dateMode === "range" ? (selectedDate === "ALL" ? new Date().toISOString().split('T')[0] : selectedDate) : selectedDate,
      dateMode === "range" ? endDate : undefined
    );
    if (res.bookers) setBookers(res.bookers);
    if (res.transactions) setTransactions(res.transactions as any[]);
    if (typeof res.openingBalance === "number") setOpeningBalance(res.openingBalance);
    if (res.availableDates) setAvailableDates(res.availableDates);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [selectedBankId, selectedDate, endDate, dateMode]);

  useEffect(() => {
    if (bookers.length > 0 && !manualName) {
      setManualName(bookers[0].name.toUpperCase());
    } else if (bookers.length === 0 && !manualName) {
      setManualName("EXTERNAL");
    }
  }, [bookers, manualName]);

  const handleMoveToTomorrow = async (txId: string) => {
    await moveBankTransactionToTomorrow(txId);
    await fetchData();
  };
  
  const handleStartEdit = (tx: Transaction) => {
    setEditTx(tx);
    setEditAmount(tx.amount.toString());
    setEditType(tx.type as "DEPOSIT" | "WITHDRAWAL");
    setEditDesc(tx.source === 'MANUAL' ? (tx.description || "") : (tx.orderBooker?.name || tx.description || tx.source));
    setEditDate(new Date(tx.date).toISOString().split('T')[0]);
  };

  const handleSaveEdit = async () => {
    if (!editTx) return;
    const amt = parseFloat(editAmount);
    if (isNaN(amt) || amt <= 0) return alert("Please enter valid amount");
    setLoading(true);
    await updateBankTransaction(editTx.id, {
      amount: amt,
      type: editType,
      description: editDesc,
      dateStr: editDate
    });
    setEditTx(null);
    await fetchData();
  };

  const handleToggleVerification = async (txId: string, verified: boolean) => {
    await toggleBankTransactionVerification(txId, verified);
    await fetchData();
  };

  const handleManualEntry = async () => {
    let sourceName = manualName.trim();
    let bookerId: string | null = null;

    if (manualName === "EXTERNAL") {
      if (!customSourceName.trim()) return; // Do not add transaction if custom source name is empty
      sourceName = customSourceName.trim();
    } else {
      if (!sourceName) return alert("Please enter or select a source.");
      const matchedBooker = bookers.find(b => b.name.toUpperCase() === sourceName.toUpperCase());
      bookerId = matchedBooker ? matchedBooker.id : null;
    }
    
    const depositAmt = parseFloat(manualDeposit) || 0;
    const withdrawAmt = parseFloat(manualWithdrawal) || 0;

    if (depositAmt === 0 && withdrawAmt === 0) {
      // Do not add the transaction if the amount is 0/blank
      return;
    }
    
    if (depositAmt > 0 && withdrawAmt > 0) return alert("Cannot be both deposit and withdrawal.");
    
    const type = withdrawAmt > 0 ? "WITHDRAWAL" : "DEPOSIT";
    const amount = withdrawAmt > 0 ? withdrawAmt : depositAmt;
    
    const resolvedDate = selectedDate === "ALL" ? new Date().toISOString().split('T')[0] : selectedDate;
    await createManualBankTransaction(
      companyId, 
      selectedBankId, 
      resolvedDate, 
      type, 
      amount, 
      sourceName, 
      bookerId
    );
    
    setManualName(bookers[0]?.name.toUpperCase() || "EXTERNAL");
    setCustomSourceName("");
    setManualDeposit("");
    setManualWithdrawal("");
    await fetchData();
  };



  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
      {/* Date Filters Header */}
      <div className="flex flex-wrap gap-4 mb-6 items-end bg-slate-50 p-4 rounded-xl border border-slate-200">
        <div className="flex flex-col">
          <label className="text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">Bank Account</label>
          <select 
            className="border p-2 rounded-lg text-lg font-bold bg-white shadow-sm outline-none"
            value={selectedBankId}
            onChange={e => setSelectedBankId(e.target.value)}
          >
            {bankAccounts.map(b => (
              <option key={b.id} value={b.id}>{b.name.toUpperCase()}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col">
          <label className="text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">Date filter mode</label>
          <select
            className="border p-2 rounded-lg font-bold text-slate-700 bg-white shadow-sm outline-none"
            value={dateMode}
            onChange={e => {
              const mode = e.target.value as "dropdown" | "range";
              setDateMode(mode);
              if (mode === "dropdown" && selectedDate !== "ALL" && !availableDates.includes(selectedDate)) {
                setSelectedDate("ALL");
              } else if (mode === "range" && selectedDate === "ALL") {
                setSelectedDate(new Date().toISOString().split('T')[0]);
              }
            }}
          >
            <option value="dropdown">Select Day / All Days</option>
            <option value="range">Specific Date Range</option>
          </select>
        </div>

        {dateMode === "dropdown" ? (
          <div className="flex flex-col min-w-[180px]">
            <label className="text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">Select Day</label>
            <select
              className="border p-2 rounded-lg font-bold text-slate-800 bg-white shadow-sm outline-none"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
            >
              <option value="ALL">🌟 ALL DAYS</option>
              {availableDates.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
              {selectedDate !== "ALL" && !availableDates.includes(selectedDate) && (
                <option value={selectedDate}>{selectedDate}</option>
              )}
            </select>
          </div>
        ) : (
          <>
            <div className="flex flex-col">
              <label className="text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">Start Date</label>
              <input 
                type="date" 
                className="border p-2 rounded-lg bg-white font-medium shadow-sm outline-none"
                value={selectedDate === "ALL" ? new Date().toISOString().split('T')[0] : selectedDate}
                onChange={e => setSelectedDate(e.target.value)}
              />
            </div>
            <div className="flex flex-col">
              <label className="text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">End Date</label>
              <input 
                type="date" 
                className="border p-2 rounded-lg bg-white font-medium shadow-sm outline-none"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
              />
            </div>
          </>
        )}

        <div className="ml-auto flex items-end">
          <button
            onClick={() => {
              const bankName = bankAccounts.find(b => b.id === selectedBankId)?.name || "Bank";
              let runBal = openingBalance;
              const bodyRows = transactions.map(tx => {
                const dep = tx.type === 'DEPOSIT' ? tx.amount : 0;
                const wit = tx.type === 'WITHDRAWAL' ? tx.amount : 0;
                runBal += dep - wit;
                const txDate = new Date(tx.date).toISOString().slice(0, 10);
                const desc = tx.source === 'MANUAL' ? (tx.orderBooker ? `${tx.orderBooker.name} (MANUAL)` : tx.description || "MANUAL") : tx.source === 'COMBINED CASH' ? 'COMBINED CASH' : (tx.orderBooker ? tx.orderBooker.name : tx.description || "DAILY");
                return [
                  txDate,
                  desc,
                  wit > 0 ? wit.toLocaleString() : "-",
                  dep > 0 ? dep.toLocaleString() : "-",
                  `${runBal.toLocaleString()} RS`,
                  tx.isVerified ? "VERIFIED" : "PENDING"
                ];
              });
              exportToPDF({
                title: `${bankName} Account Ledger Statement`,
                subtitle: `Period: ${dateMode === 'dropdown' ? selectedDate : `${selectedDate} to ${endDate}`}`,
                filename: `bank_ledger_${bankName}_${selectedDate}.pdf`,
                head: [["Date", "Source / Description", "Withdrawal (-- / Dr)", "Deposit (+ / Cr)", "Running Balance", "Status"]],
                body: bodyRows,
                stats: [
                  { label: "Opening Balance", value: `${openingBalance.toLocaleString()} RS` },
                  { label: "Closing Balance", value: `${runBal.toLocaleString()} RS` }
                ]
              });
            }}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer"
          >
            <span>📄</span> Export PDF Ledger
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-500">Loading ledger...</div>
      ) : (
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto border border-slate-200 rounded-lg shadow-sm">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="sticky top-0 z-20">
                  <th colSpan={7} className="bg-slate-800 text-white p-3 text-center border border-slate-700 font-bold text-lg tracking-wider uppercase">
                    {bankAccounts.find(b => b.id === selectedBankId)?.name} Bank Account Statement
                  </th>
                </tr>
                <tr className="bg-slate-100 sticky top-[44px] z-20 border-b border-slate-300 font-bold text-slate-700 text-xs">
                  <th className="p-3 border text-left w-32">DATE</th>
                  <th className="p-3 border text-left">SOURCE / DESCRIPTION</th>
                  <th className="p-3 border text-right w-36">WITHDRAWAL (-- / Dr)</th>
                  <th className="p-3 border text-right w-36">DEPOSIT (+ / Cr)</th>
                  <th className="p-3 border text-right w-44 bg-yellow-50/50">BALANCE</th>
                  <th className="p-3 border text-center w-24">VERIFY</th>
                  <th className="p-3 border text-center w-32">ACTION</th>
                </tr>
              </thead>
              <tbody>
                {/* Opening Balance Row */}
                <tr className="bg-slate-50 font-bold border-b border-slate-200">
                  <td className="p-3 border text-slate-500 font-mono text-xs">
                    {selectedDate === "ALL" ? "ALL DATES" : selectedDate}
                  </td>
                  <td className="p-3 border text-slate-600 uppercase tracking-wider text-[11px] font-extrabold">
                    🏦 OPENING BALANCE
                  </td>
                  <td className="p-3 border bg-slate-100/10"></td>
                  <td className="p-3 border bg-slate-100/10"></td>
                  <td className="p-3 border text-right text-slate-900 bg-yellow-50/30 font-mono">
                    {openingBalance.toLocaleString()} RS
                  </td>
                  <td className="p-3 border"></td>
                  <td className="p-3 border"></td>
                </tr>

                {/* Transactions list */}
                {(() => {
                  let currentRunningBalance = openingBalance;
                  return transactions.map(tx => {
                    const depositVal = tx.type === 'DEPOSIT' ? tx.amount : 0;
                    const withdrawVal = tx.type === 'WITHDRAWAL' ? tx.amount : 0;
                    currentRunningBalance += depositVal - withdrawVal;
                    
                    const txDate = new Date(tx.date).toISOString().slice(0, 10);
                    const isCleared = tx.status === 'CLEARED';

                    return (
                      <tr key={tx.id} className="hover:bg-slate-50 transition-colors border-b border-slate-200">
                        <td className="p-3 border text-slate-600 font-mono text-sm">{txDate}</td>
                        <td className="p-3 border font-medium">
                          <div className="flex items-center gap-2">
                            <span className={`w-6 h-6 rounded-full font-bold flex items-center justify-center text-[10px] border ${
                              tx.source === 'COMBINED CASH'
                                ? "bg-green-50 text-green-700 border-green-100"
                                : tx.orderBooker 
                                  ? "bg-blue-50 text-blue-700 border-blue-100" 
                                  : "bg-purple-50 text-purple-700 border-purple-100"
                            }`}>
                              {tx.source === 'COMBINED CASH'
                                ? "C"
                                : tx.orderBooker 
                                  ? tx.orderBooker.name.charAt(0).toUpperCase() 
                                  : (tx.description?.charAt(0).toUpperCase() || "E")}
                            </span>
                            <div>
                              <div className={`text-sm font-bold ${
                                tx.source === 'COMBINED CASH'
                                  ? "text-green-700"
                                  : tx.orderBooker
                                    ? "text-slate-800"
                                    : "text-purple-700"
                              }`}>
                                {tx.source === 'MANUAL'
                                  ? (tx.orderBooker ? `${tx.orderBooker.name.toUpperCase()} (MANUAL)` : tx.description?.toUpperCase() || "MANUAL")
                                  : tx.source === 'COMBINED CASH'
                                    ? 'COMBINED CASH'
                                    : (tx.orderBooker ? tx.orderBooker.name.toUpperCase() : tx.description?.toUpperCase() || "DAILY")}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-3 border text-right font-bold text-red-600 bg-red-50/10 font-mono">
                          {withdrawVal > 0 ? withdrawVal.toLocaleString() : "-"}
                        </td>
                        <td className="p-3 border text-right font-bold text-green-700 bg-green-50/10 font-mono">
                          {depositVal > 0 ? depositVal.toLocaleString() : "-"}
                        </td>
                        <td className="p-3 border text-right font-bold text-slate-800 bg-yellow-50/20 font-mono">
                          {currentRunningBalance.toLocaleString()} RS
                        </td>
                        <td className="p-3 border text-center">
                          {tx.isVerified ? (
                            <button
                              onClick={() => handleToggleVerification(tx.id, false)}
                              title="Click to mark unverified"
                              className="inline-flex items-center gap-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border border-emerald-300 px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider transition-colors cursor-pointer shadow-sm"
                            >
                              ✔ VERIFIED
                            </button>
                          ) : (
                            <button
                              onClick={() => handleToggleVerification(tx.id, true)}
                              title="Click to verify"
                              className="inline-flex items-center gap-1 bg-amber-100 hover:bg-amber-200 text-amber-800 border border-amber-300 px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-sm"
                            >
                              ⏳ Verify Now
                            </button>
                          )}
                        </td>
                        <td className="p-3 border text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button 
                              type="button"
                              onClick={() => handleStartEdit(tx)}
                              className="text-xs bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer font-bold flex items-center gap-1 shadow-sm"
                              title="Edit entry"
                            >
                              ✏️ Edit
                            </button>
                            {tx.source !== 'MANUAL' && (
                              <button 
                                type="button"
                                onClick={() => handleMoveToTomorrow(tx.id)}
                                className="text-xs bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-600 px-2 py-1.5 rounded-lg transition-colors cursor-pointer font-bold shadow-sm"
                                title="Move missing transaction to tomorrow"
                              >
                                ➡️ Move
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  });
                })()}

                {/* Closing Balance Row */}
                {(() => {
                  const finalBalance = transactions.reduce((sum, tx) => {
                    const change = tx.type === 'DEPOSIT' ? tx.amount : -tx.amount;
                    return sum + change;
                  }, openingBalance);

                  return (
                    <tr className="bg-slate-100 font-extrabold border-t-2 border-slate-300 border-b-2 border-slate-300">
                      <td className="p-3 border text-slate-500 font-mono text-xs">
                        {dateMode === "range" ? endDate : selectedDate}
                      </td>
                      <td className="p-3 border text-slate-800 uppercase tracking-wider text-[11px] font-black">
                        🏦 CLOSING BALANCE
                      </td>
                      <td className="p-3 border bg-slate-200/20"></td>
                      <td className="p-3 border bg-slate-200/20"></td>
                      <td className="p-3 border text-right text-slate-900 bg-yellow-100/50 font-mono">
                        {finalBalance.toLocaleString()} RS
                      </td>
                      <td className="p-3 border"></td>
                      <td className="p-3 border"></td>
                    </tr>
                  );
                })()}

                {/* Add New Manual Row */}
                <tr className="bg-slate-50 border-t border-slate-200">
                  <td className="p-3 border font-mono text-slate-400 text-sm">
                    {selectedDate === "ALL" ? new Date().toISOString().split('T')[0] : selectedDate}
                  </td>
                  <td className="p-3 border">
                    <div className="flex flex-col gap-1">
                      <select 
                        className="w-full p-2 border border-slate-300 rounded font-bold bg-white outline-none uppercase shadow-sm text-slate-700 cursor-pointer text-xs"
                        value={manualName}
                        onChange={e => setManualName(e.target.value)}
                      >
                        {bookers.map(b => (
                          <option key={b.id} value={b.name.toUpperCase()}>{b.name.toUpperCase()}</option>
                        ))}
                        <option value="EXTERNAL">EXTERNAL / OTHER...</option>
                      </select>
                      {manualName === "EXTERNAL" && (
                        <input 
                          type="text" 
                          placeholder="Source Name (e.g. CIDA)" 
                          className="w-full p-2 border border-blue-400 rounded font-bold bg-white outline-none uppercase shadow-sm text-slate-700 mt-1 placeholder:normal-case focus:ring-1 focus:ring-blue-400 text-xs"
                          value={customSourceName}
                          onChange={e => setCustomSourceName(e.target.value)}
                          autoFocus
                        />
                      )}
                    </div>
                  </td>
                  <td className="p-0 border">
                    <input 
                      type="number" 
                      placeholder="--" 
                      className="w-full h-full p-3 bg-white text-right font-bold text-red-600 outline-none text-sm placeholder:text-red-300 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]"
                      value={manualWithdrawal}
                      onChange={e => { setManualWithdrawal(e.target.value); setManualDeposit(""); }}
                    />
                  </td>
                  <td className="p-0 border">
                    <input 
                      type="number" 
                      placeholder="+" 
                      className="w-full h-full p-3 bg-white text-right font-bold text-green-700 outline-none text-sm placeholder:text-green-300 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]"
                      value={manualDeposit}
                      onChange={e => { setManualDeposit(e.target.value); setManualWithdrawal(""); }}
                    />
                  </td>
                  <td className="p-3 border text-right text-slate-400 bg-yellow-50/20 font-bold font-mono">-</td>
                  <td className="p-3 border bg-slate-50"></td>
                  <td className="p-3 border text-center">
                    <button 
                      type="button"
                      onClick={handleManualEntry} 
                      className="bg-slate-800 text-white text-xs px-4 py-2 font-bold rounded-lg hover:bg-slate-900 transition-colors cursor-pointer shadow-sm"
                    >
                      Save
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
      )}

      {/* Edit Transaction Modal */}
      {editTx && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <span>✏️</span> Edit Bank Entry
              </h3>
              <button 
                onClick={() => setEditTx(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Transaction Date</label>
                <input 
                  type="date"
                  className="w-full border p-2.5 rounded-xl font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500"
                  value={editDate}
                  onChange={e => setEditDate(e.target.value)}
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Type</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditType("DEPOSIT")}
                    className={`flex-1 py-2 rounded-xl font-bold text-sm transition-all border ${
                      editType === "DEPOSIT" ? "bg-green-600 text-white border-green-600 shadow-sm" : "bg-slate-50 text-slate-600 border-slate-200"
                    }`}
                  >
                    ➕ DEPOSIT
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditType("WITHDRAWAL")}
                    className={`flex-1 py-2 rounded-xl font-bold text-sm transition-all border ${
                      editType === "WITHDRAWAL" ? "bg-red-600 text-white border-red-600 shadow-sm" : "bg-slate-50 text-slate-600 border-slate-200"
                    }`}
                  >
                    ➖ WITHDRAWAL
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Amount (RS)</label>
                <input 
                  type="number"
                  className="w-full border p-2.5 rounded-xl font-bold text-lg text-slate-800 outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  value={editAmount}
                  onChange={e => setEditAmount(e.target.value)}
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1">Description / Source</label>
                <input 
                  type="text"
                  className="w-full border p-2.5 rounded-xl font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500 uppercase"
                  value={editDesc}
                  onChange={e => setEditDesc(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t">
              <button
                type="button"
                onClick={() => setEditTx(null)}
                className="px-4 py-2 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={loading}
                className="px-5 py-2 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-colors disabled:opacity-50"
              >
                {loading ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
