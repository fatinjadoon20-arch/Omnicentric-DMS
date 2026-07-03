"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { 
  getDistributionExpenses, 
  updateCompanyPercentage, 
  upsertDistributionExpense,
  createDistributionExpense,
  deleteDistributionExpense,
  saveDefaultExpense 
} from "./actions";
import { exportToPDF } from "@/lib/pdfExport";

type Company = {
  id: string;
  name: string;
  code: string;
  expensePercentage: number;
};

type Expense = {
  id: string;
  date: Date;
  description: string;
  amount: number;
};

type DefaultExpense = {
  description: string;
  amount: number;
};

const EXPENSE_CATEGORIES = [
  "RENT",
  "LODERS",
  "TAX LAWYER",
  "VANS",
  "ACCOUNTANT",
  "CASHIER BASIT",
  "GUARD GUL HAMEED",
  "OFFICE BOY",
  "ELECTRICITY + SOLAR",
  "TELEPHONE",
  "REFRESHMENT+GAS",
  "STATIONARY",
  "FOOD+LABOUR+S S+EOBI",
  "SOCIAL SECURITY",
  "LISENCE 20+20+8",
  "MASK+ DETTOL+ MIS",
  "SUPERV",
  "CANT BORD",
  "REPARING",
  "PRINTER",
  "EOBI",
  "POLICE",
  "EXCISE PROF TAX"
];

export default function DistributionExpensesClient() {
  const [monthStr, setMonthStr] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}`;
  });

  const [activeTab, setActiveTab] = useState<"log" | "percent" | "defaults">("log");
  const [loading, setLoading] = useState(true);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [defaults, setDefaults] = useState<DefaultExpense[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);

  // Edit monthly manual expense states
  const [editExpenseDesc, setEditExpenseDesc] = useState<string | null>(null);
  const [editExpenseVal, setEditExpenseVal] = useState("");

  // Edit default expense states
  const [editDefaultDesc, setEditDefaultDesc] = useState<string | null>(null);
  const [editDefaultVal, setEditDefaultVal] = useState("");

  // Edit percentage states
  const [editCompanyId, setEditCompanyId] = useState<string | null>(null);
  const [editPercentageVal, setEditPercentageVal] = useState("");

  // Add external expense form states
  const [extDesc, setExtDesc] = useState("");
  const [extAmount, setExtAmount] = useState("");
  const [extSaving, setExtSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await getDistributionExpenses(monthStr);
      setExpenses(data.expenses);
      setDefaults(data.defaults);
      setCompanies(data.companies);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [monthStr]);

  const handleSaveExpense = async (desc: string) => {
    const val = parseFloat(editExpenseVal);
    if (!isNaN(val) && val >= 0) {
      setLoading(true);
      await upsertDistributionExpense(monthStr, desc, val);
      await loadData();
    }
    setEditExpenseDesc(null);
  };

  const handleSaveDefault = async (desc: string) => {
    const val = parseFloat(editDefaultVal);
    if (!isNaN(val) && val >= 0) {
      setLoading(true);
      await saveDefaultExpense(desc, val);
      await loadData();
    }
    setEditDefaultDesc(null);
  };

  const handleSavePercentage = async (companyId: string) => {
    const val = parseFloat(editPercentageVal);
    if (!isNaN(val) && val >= 0 && val <= 100) {
      setLoading(true);
      await updateCompanyPercentage(companyId, val);
      await loadData();
    }
    setEditCompanyId(null);
  };

  const handleAddExternalExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extDesc.trim() || !extAmount || parseFloat(extAmount) <= 0) return;

    setExtSaving(true);
    try {
      // Save it on the 1st of the selected month
      const dateStr = `${monthStr}-01`;
      await createDistributionExpense(dateStr, extDesc.trim(), parseFloat(extAmount));
      setExtDesc("");
      setExtAmount("");
      await loadData();
    } catch (err) {
      console.error(err);
    }
    setExtSaving(false);
  };

  const handleDeleteExpense = async (id: string) => {
    if (!confirm("Are you sure you want to delete this custom expense?")) return;
    setLoading(true);
    await deleteDistributionExpense(id);
    await loadData();
  };

  // Compile predefined categories values
  const fixedRows = useMemo(() => {
    return EXPENSE_CATEGORIES.map((category, index) => {
      const override = expenses.find(e => e.description.toUpperCase() === category.toUpperCase());
      const defRecord = defaults.find(d => d.description.toUpperCase() === category.toUpperCase());
      const defaultAmount = defRecord ? defRecord.amount : 0;
      
      const hasDefault = defaultAmount > 0;

      return {
        sNo: index + 1,
        category,
        amount: hasDefault ? defaultAmount : (override ? override.amount : 0),
        isEditable: !hasDefault,
        defaultAmount
      };
    });
  }, [expenses, defaults]);

  // Compile external/custom expenses
  const externalRows = useMemo(() => {
    return expenses.filter(
      e => !EXPENSE_CATEGORIES.includes(e.description.toUpperCase())
    );
  }, [expenses]);

  // Total monthly calculations
  const totalExpense = useMemo(() => {
    const fixedTotal = fixedRows.reduce((sum, r) => sum + r.amount, 0);
    const externalTotal = externalRows.reduce((sum, r) => sum + r.amount, 0);
    return fixedTotal + externalTotal;
  }, [fixedRows, externalRows]);

  const totalPercentage = useMemo(() => {
    return companies.reduce((sum, c) => sum + c.expensePercentage, 0);
  }, [companies]);

  const splits = useMemo(() => {
    return companies.map(c => {
      const share = totalExpense * (c.expensePercentage / 100);
      return {
        ...c,
        share
      };
    });
  }, [companies, totalExpense]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href="/" className="text-sm font-medium text-slate-500 hover:underline mb-2 inline-block">
          &larr; Back to Dashboard
        </Link>
        <div className="flex items-center gap-3 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-4xl">🏢</span>
          <div className="flex-1">
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Distribution Expenses</h1>
            <p className="text-slate-500 font-medium">Track total distribution expenses and automatically split them among companies</p>
          </div>
          <div className="flex items-center gap-3">
            <input 
              type="month" 
              value={monthStr} 
              onChange={e => setMonthStr(e.target.value)}
              className="p-2 border border-slate-300 rounded font-bold shadow-sm bg-slate-50"
            />
            <button
              onClick={() => {
                exportToPDF({
                  title: `Monthly Distribution Expenses Split Sheet (${monthStr})`,
                  filename: `distribution_expenses_${monthStr}.pdf`,
                  head: [["Company Code", "Company Name", "Fixed Share %", "Allocated Share Amount"]],
                  body: splits.map(c => [
                    c.code,
                    c.name,
                    `${c.expensePercentage}%`,
                    `${Math.round(c.share).toLocaleString()} RS`
                  ]),
                  foot: [["TOTAL", "-", `${totalPercentage}%`, `${Math.round(totalExpense).toLocaleString()} RS`]],
                  stats: [
                    { label: "Total Distribution Expenses", value: `${Math.round(totalExpense).toLocaleString()} RS` },
                    { label: "Total Allocation Ratio", value: `${totalPercentage}%` }
                  ]
                });
              }}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer"
            >
              <span>📄</span> Export PDF
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 border-b border-slate-200">
        <button
          onClick={() => setActiveTab("log")}
          className={`pb-3 font-bold text-sm tracking-tight border-b-2 px-1 transition-all ${
            activeTab === "log" ? "border-slate-900 text-slate-900" : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          Expenses Log & Split
        </button>
        <button
          onClick={() => setActiveTab("defaults")}
          className={`pb-3 font-bold text-sm tracking-tight border-b-2 px-1 transition-all ${
            activeTab === "defaults" ? "border-slate-900 text-slate-900" : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          Fix Default Expenses
        </button>
        <button
          onClick={() => setActiveTab("percent")}
          className={`pb-3 font-bold text-sm tracking-tight border-b-2 px-1 transition-all ${
            activeTab === "percent" ? "border-slate-900 text-slate-900" : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          Company Percentages
        </button>
      </div>

      {totalPercentage !== 100 && (
        <div className="bg-amber-50 text-amber-800 p-4 rounded-xl border border-amber-200 font-medium flex items-center gap-2">
          <span>⚠️</span>
          <span>
            The sum of all company percentages is <strong>{totalPercentage}%</strong>. It should equal <strong>100%</strong> to ensure all expenses are fully allocated.
          </span>
        </div>
      )}

      {activeTab === "log" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Columns: Sheet Table & External Form */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="p-4 bg-slate-50 border-b border-slate-200">
                <h2 className="font-bold text-slate-800 text-base">Monthly Predefined Expenses</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  <strong>Fixed</strong> rows show globally configured defaults. <strong>Manual</strong> rows allow monthly amount inputs.
                </p>
              </div>
              {loading ? (
                <div className="p-10 text-center text-slate-500 font-bold">Loading records...</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="p-3 font-bold w-16 text-center">S.No</th>
                        <th className="p-3 font-bold">Expense Head</th>
                        <th className="p-3 font-bold text-right w-64">Monthly Amount (Rs.)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {fixedRows.map(row => {
                        const isEditing = editExpenseDesc === row.category && row.isEditable;
                        return (
                          <tr key={row.category} className="hover:bg-slate-50 transition-colors">
                            <td className="p-3 text-center text-slate-500 font-mono font-bold border-r border-slate-100">{row.sNo}</td>
                            <td className="p-3 font-semibold text-slate-900 border-r border-slate-100">{row.category}</td>
                            <td className="p-0 text-right relative group">
                              {row.isEditable ? (
                                isEditing ? (
                                  <input
                                    type="number"
                                    className="p-3 font-bold font-mono text-right bg-white outline-none w-full border-l border-slate-100"
                                    autoFocus
                                    placeholder="0"
                                    value={editExpenseVal}
                                    onChange={e => setEditExpenseVal(e.target.value)}
                                    onBlur={() => handleSaveExpense(row.category)}
                                    onKeyDown={e => e.key === 'Enter' && handleSaveExpense(row.category)}
                                  />
                                ) : (
                                  <div
                                    className="p-3 font-bold font-mono text-right cursor-pointer hover:bg-slate-100 w-full text-blue-600"
                                    onClick={() => {
                                      setEditExpenseDesc(row.category);
                                      setEditExpenseVal(row.amount > 0 ? row.amount.toString() : "");
                                    }}
                                  >
                                    {row.amount > 0 ? row.amount.toLocaleString() : "-"}
                                    <span className="text-[10px] ml-1 text-blue-400 font-normal">(manual)</span>
                                  </div>
                                )
                              ) : (
                                <div className="p-3 font-black font-mono text-right text-slate-900 bg-slate-50/50">
                                  {row.amount.toLocaleString()}
                                  <span className="text-[10px] ml-1 text-slate-400 font-normal">(fixed)</span>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* External / One-off Expenses */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm space-y-4">
              <div className="p-4 bg-slate-50 border-b border-slate-200">
                <h2 className="font-bold text-slate-800 text-base">External / One-off Expenses</h2>
                <p className="text-xs text-slate-500 mt-0.5">Add any extra distribution expenses not covered by the fixed categories</p>
              </div>

              <div className="p-4">
                {/* Form */}
                <form onSubmit={handleAddExternalExpense} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end bg-slate-50 p-4 rounded-xl border border-slate-200 mb-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-slate-600 mb-1">Expense Description</label>
                    <input
                      type="text"
                      placeholder="e.g. Office Repair, Laptop Charger purchase"
                      value={extDesc}
                      onChange={e => setExtDesc(e.target.value)}
                      className="w-full p-2 border border-slate-300 rounded font-medium bg-white text-sm"
                      required
                    />
                  </div>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <label className="block text-xs font-bold text-slate-600 mb-1">Amount (Rs.)</label>
                      <input
                        type="number"
                        placeholder="amount"
                        value={extAmount}
                        onChange={e => setExtAmount(e.target.value)}
                        className="w-full p-2 border border-slate-300 rounded font-semibold bg-white text-sm"
                        required
                        min="1"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={extSaving}
                      className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 rounded shadow-sm disabled:opacity-50 text-sm h-9 shrink-0 self-end"
                    >
                      {extSaving ? "..." : "Add"}
                    </button>
                  </div>
                </form>

                {/* List */}
                {externalRows.length > 0 ? (
                  <div className="overflow-x-auto border border-slate-100 rounded-xl">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                          <th className="p-3 w-16 text-center">S.No</th>
                          <th className="p-3">Description</th>
                          <th className="p-3 text-right w-48">Amount (Rs.)</th>
                          <th className="p-3 text-center w-24">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {externalRows.map((ext, idx) => (
                          <tr key={ext.id} className="hover:bg-slate-50 transition-colors">
                            <td className="p-3 text-center text-slate-500 font-mono font-semibold">{idx + 1}</td>
                            <td className="p-3 font-semibold text-slate-950">{ext.description}</td>
                            <td className="p-3 text-right font-black font-mono text-slate-950">{ext.amount.toLocaleString()}</td>
                            <td className="p-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleDeleteExpense(ext.id)}
                                className="text-xs text-rose-600 hover:text-rose-800 font-bold"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-slate-400 font-medium text-center text-sm py-4">No external expenses logged for this month.</p>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Split summary */}
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="p-4 bg-slate-800 text-white">
                <h2 className="font-bold text-lg">Expense Split Summary</h2>
                <p className="text-slate-300 text-xs mt-0.5">Calculated shares for companies</p>
              </div>
              <div className="p-6 space-y-6">
                {/* Total box */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex justify-between items-center">
                  <span className="font-bold text-slate-600">Total Expenses</span>
                  <span className="text-2xl font-black font-mono text-slate-900">
                    Rs. {totalExpense.toLocaleString()}
                  </span>
                </div>

                {/* Splits list */}
                <div className="space-y-3">
                  <h3 className="font-bold text-slate-700 text-sm uppercase tracking-wider">Allocation</h3>
                  <div className="divide-y divide-slate-100">
                    {splits.map(c => (
                      <div key={c.id} className="py-3 flex justify-between items-center text-sm">
                        <div>
                          <div className="font-bold text-slate-900">{c.name}</div>
                          <div className="text-xs text-slate-500 font-semibold">{c.expensePercentage}% Fixed Share</div>
                        </div>
                        <div className="text-right">
                          <span className="font-black font-mono text-blue-600 text-base">
                            Rs. {c.share.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "defaults" && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm max-w-2xl">
          <div className="p-4 bg-slate-50 border-b border-slate-200">
            <h2 className="font-bold text-slate-800 text-base">Fix Default Expenses</h2>
            <p className="text-xs text-slate-500 mt-0.5">Define standard monthly default costs. They automatically pre-fill each new month.</p>
          </div>
          <div className="p-4">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="p-3 font-bold w-16 text-center">S.No</th>
                  <th className="p-3 font-bold">Expense Head</th>
                  <th className="p-3 font-bold text-right w-64">Default Amount (Rs.)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fixedRows.map(row => {
                  const isEditing = editDefaultDesc === row.category;
                  return (
                    <tr key={row.category} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 text-center text-slate-500 font-mono font-bold border-r border-slate-100">{row.sNo}</td>
                      <td className="p-3 font-semibold text-slate-950 border-r border-slate-100">{row.category}</td>
                      <td className="p-0 text-right relative group">
                        {isEditing ? (
                          <input
                            type="number"
                            className="p-3 font-bold font-mono text-right bg-white outline-none w-full border-l border-slate-100"
                            autoFocus
                            placeholder="0"
                            value={editDefaultVal}
                            onChange={e => setEditDefaultVal(e.target.value)}
                            onBlur={() => handleSaveDefault(row.category)}
                            onKeyDown={e => e.key === 'Enter' && handleSaveDefault(row.category)}
                          />
                        ) : (
                          <div
                            className="p-3 font-bold font-mono text-right cursor-pointer hover:bg-slate-100 w-full"
                            onClick={() => {
                              setEditDefaultDesc(row.category);
                              setEditDefaultVal(row.defaultAmount > 0 ? row.defaultAmount.toString() : "");
                            }}
                          >
                            {row.defaultAmount > 0 ? row.defaultAmount.toLocaleString() : "-"}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "percent" && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm max-w-2xl">
          <div className="p-4 bg-slate-50 border-b border-slate-200">
            <h2 className="font-bold text-slate-800 text-base">Configure Company Percentages</h2>
            <p className="text-xs text-slate-500 mt-0.5">Define how shared expenses are split among companies</p>
          </div>
          <div className="p-4">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="p-3 font-bold">Company Code</th>
                  <th className="p-3 font-bold">Company Name</th>
                  <th className="p-3 font-bold text-right w-44">Fixed Share (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {companies.map(c => {
                  const isEditing = editCompanyId === c.id;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-bold text-slate-500 font-mono">{c.code}</td>
                      <td className="p-3 font-bold text-slate-900">{c.name}</td>
                      <td className="p-0 text-right relative group">
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            className="p-3 font-bold font-mono text-right bg-white outline-none w-32 border-l border-slate-200"
                            autoFocus
                            value={editPercentageVal}
                            onChange={e => setEditPercentageVal(e.target.value)}
                            onBlur={() => handleSavePercentage(c.id)}
                            onKeyDown={e => e.key === 'Enter' && handleSavePercentage(c.id)}
                          />
                        ) : (
                          <div
                            className="p-3 font-bold font-mono text-right cursor-pointer hover:bg-slate-100 w-full"
                            onClick={() => {
                              setEditCompanyId(c.id);
                              setEditPercentageVal(c.expensePercentage.toString());
                            }}
                          >
                            {c.expensePercentage}%
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-slate-200 bg-slate-50 text-sm font-bold text-right">
                <tr>
                  <td colSpan={2} className="p-3 text-slate-700">Total Allocation</td>
                  <td className={`p-3 font-black font-mono ${totalPercentage === 100 ? "text-green-600" : "text-amber-600"}`}>
                    {totalPercentage}%
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
