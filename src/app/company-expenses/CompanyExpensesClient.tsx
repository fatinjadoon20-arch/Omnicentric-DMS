"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { 
  getCompanyExpensesData, 
  upsertCompanyIndividualExpense, 
  deleteCompanyIndividualExpense,
  getCompanyRoiSummary,
  updateRoiSummaryValues,
  upsertSupportItem,
  deleteSupportItem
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

type CompanyIndividualExpense = {
  id: string;
  description: string;
  amount: number;
};

type SupportItem = {
  id: string;
  head: string;
  qty: number;
  rate: number;
  amount: number;
};

type RoiSummary = {
  id: string;
  tradeValue: number;
  invoiceValue: number;
  passOn: number;
  investment: number;
  supportItems: SupportItem[];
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

export default function CompanyExpensesClient() {
  const [monthStr, setMonthStr] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}`;
  });

  const searchParams = useSearchParams();
  const paramCompanyId = searchParams.get("companyId") || "";

  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState(paramCompanyId);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

  const [activeTab, setActiveTab] = useState<"expenses" | "roi">("expenses");

  const [loading, setLoading] = useState(true);
  const [distributionExpenses, setDistributionExpenses] = useState<Expense[]>([]);
  const [distributionDefaults, setDistributionDefaults] = useState<DefaultExpense[]>([]);
  const [individualExpenses, setIndividualExpenses] = useState<CompanyIndividualExpense[]>([]);

  // ROI Summary state
  const [roiSummary, setRoiSummary] = useState<RoiSummary | null>(null);
  const [tradeValInput, setTradeValInput] = useState("0");
  const [invoiceValInput, setInvoiceValInput] = useState("0");
  const [passOnInput, setPassOnInput] = useState("0");
  const [investmentInput, setInvestmentInput] = useState("0");

  // Support item inline editing
  const [editSupportId, setEditSupportId] = useState<string | null>(null);
  const [editSupportHead, setEditSupportHead] = useState("");
  const [editSupportQty, setEditSupportQty] = useState("");
  const [editSupportRate, setEditSupportRate] = useState("");

  // New support item form
  const [newSupportHead, setNewSupportHead] = useState("");
  const [newSupportQty, setNewSupportQty] = useState("1");
  const [newSupportRate, setNewSupportRate] = useState("0");

  // Inline editing states for direct individual expenses
  const [editDesc, setEditDesc] = useState<string | null>(null);
  const [editVal, setEditVal] = useState("");

  // Direct custom expense form states
  const [customDesc, setCustomDesc] = useState("");
  const [customAmount, setCustomAmount] = useState("");
  const [savingCustom, setSavingCustom] = useState(false);

  const loadData = async (targetCompanyId?: string) => {
    setLoading(true);
    try {
      const idToFetch = targetCompanyId || selectedCompanyId;
      const data = await getCompanyExpensesData(idToFetch, monthStr);
      setCompanies(data.companies);
      setSelectedCompany(data.selectedCompany);
      if (data.selectedCompany) {
        setSelectedCompanyId(data.selectedCompany.id);
        const roiData = await getCompanyRoiSummary(data.selectedCompany.id, monthStr);
        setRoiSummary(roiData);
        if (roiData) {
          setTradeValInput(roiData.tradeValue.toString());
          setInvoiceValInput(roiData.invoiceValue.toString());
          setPassOnInput(roiData.passOn.toString());
          setInvestmentInput(roiData.investment.toString());
        }
      }
      setDistributionExpenses(data.distributionExpenses);
      setDistributionDefaults(data.distributionDefaults);
      setIndividualExpenses(data.individualExpenses);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    const currentParamId = searchParams.get("companyId") || "";
    loadData(currentParamId || selectedCompanyId);
  }, [monthStr, searchParams]);

  const handleCompanyChange = (id: string) => {
    setSelectedCompanyId(id);
    loadData(id);
  };

  const handleSaveIndividualExpense = async (desc: string) => {
    if (!selectedCompany) return;
    const val = parseFloat(editVal);
    if (isNaN(val) || val < 0) {
      setEditDesc(null);
      return;
    }
    setLoading(true);
    await upsertCompanyIndividualExpense(selectedCompany.id, monthStr, desc, val);
    await loadData();
  };

  const handleAddCustomExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCompany || !customDesc.trim() || !customAmount || parseFloat(customAmount) <= 0) return;

    setSavingCustom(true);
    try {
      await upsertCompanyIndividualExpense(selectedCompany.id, monthStr, customDesc.trim(), parseFloat(customAmount));
      setCustomDesc("");
      setCustomAmount("");
      await loadData();
    } catch (err) {
      console.error(err);
    }
    setSavingCustom(false);
  };

  const handleDeleteCustomExpense = async (id: string) => {
    if (!confirm("Are you sure you want to delete this company-specific expense?")) return;
    setLoading(true);
    await deleteCompanyIndividualExpense(id);
    await loadData();
  };

  const handleSaveRoiValues = async () => {
    if (!roiSummary) return;
    await updateRoiSummaryValues(roiSummary.id, {
      tradeValue: parseFloat(tradeValInput) || 0,
      invoiceValue: parseFloat(invoiceValInput) || 0,
      passOn: parseFloat(passOnInput) || 0,
      investment: parseFloat(investmentInput) || 0
    });
    await loadData();
  };

  const handleStartEditSupport = (item: SupportItem) => {
    setEditSupportId(item.id);
    setEditSupportHead(item.head);
    setEditSupportQty(item.qty.toString());
    setEditSupportRate(item.rate.toString());
  };

  const handleSaveSupport = async (item: SupportItem) => {
    if (!roiSummary) return;
    const q = parseFloat(editSupportQty) || 0;
    const r = parseFloat(editSupportRate) || 0;
    setLoading(true);
    await upsertSupportItem(roiSummary.id, item.id, {
      head: editSupportHead.trim() || item.head,
      qty: q,
      rate: r,
      amount: q * r
    });
    setEditSupportId(null);
    await loadData();
  };

  const handleAddSupportItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roiSummary || !newSupportHead.trim()) return;
    const q = parseFloat(newSupportQty) || 0;
    const r = parseFloat(newSupportRate) || 0;
    setLoading(true);
    await upsertSupportItem(roiSummary.id, null, {
      head: newSupportHead.trim(),
      qty: q,
      rate: r,
      amount: q * r
    });
    setNewSupportHead("");
    setNewSupportQty("1");
    setNewSupportRate("0");
    await loadData();
  };

  const handleDeleteSupport = async (id: string) => {
    if (!confirm("Remove this support item?")) return;
    setLoading(true);
    await deleteSupportItem(id);
    await loadData();
  };

  // Compile grid rows
  const rows = useMemo(() => {
    if (!selectedCompany) return [];

    const percentage = selectedCompany.expensePercentage;

    // 1. Predefined Categories
    const predefinedRows = EXPENSE_CATEGORIES.map((category, index) => {
      const distOverride = distributionExpenses.find(e => e.description.toUpperCase() === category.toUpperCase());
      const distDefault = distributionDefaults.find(d => d.description.toUpperCase() === category.toUpperCase());
      
      const hasDefault = distDefault && distDefault.amount > 0;
      const distAmount = hasDefault ? distDefault.amount : (distOverride ? distOverride.amount : 0);

      const calculatedShare = distAmount * (percentage / 100);

      const indExpense = individualExpenses.find(e => e.description.toUpperCase() === category.toUpperCase());
      const individualAmount = indExpense ? indExpense.amount : 0;

      return {
        sNo: index + 1,
        category,
        distAmount,
        percentage,
        calculatedShare,
        individualAmount,
        totalCost: calculatedShare + individualAmount,
        isPredefined: true,
        isSharedExternal: false,
        isSupportDeduction: false,
        id: indExpense ? indExpense.id : null
      };
    });

    // 2. Shared External Distribution Expenses
    const extDistExpenses = distributionExpenses.filter(
      e => !EXPENSE_CATEGORIES.includes(e.description.toUpperCase())
    );

    const sharedExternalRows = extDistExpenses.map((ext, index) => {
      const distAmount = ext.amount;
      const calculatedShare = distAmount * (percentage / 100);

      const indExpense = individualExpenses.find(e => e.description.toUpperCase() === ext.description.toUpperCase());
      const individualAmount = indExpense ? indExpense.amount : 0;

      return {
        sNo: predefinedRows.length + index + 1,
        category: ext.description,
        distAmount,
        percentage,
        calculatedShare,
        individualAmount,
        totalCost: calculatedShare + individualAmount,
        isPredefined: false,
        isSharedExternal: true,
        isSupportDeduction: false,
        id: indExpense ? indExpense.id : null
      };
    });

    // 3. Direct Company Custom Expenses
    const customIndExpenses = individualExpenses.filter(e => {
      const isPredef = EXPENSE_CATEGORIES.includes(e.description.toUpperCase());
      const isSharedExt = extDistExpenses.some(ext => ext.description.toUpperCase() === e.description.toUpperCase());
      return !isPredef && !isSharedExt;
    });

    const customIndividualRows = customIndExpenses.map((ind, index) => {
      return {
        sNo: predefinedRows.length + sharedExternalRows.length + index + 1,
        category: ind.description,
        distAmount: 0,
        percentage: 0,
        calculatedShare: 0,
        individualAmount: ind.amount,
        totalCost: ind.amount,
        isPredefined: false,
        isSharedExternal: false,
        isSupportDeduction: false,
        id: ind.id
      };
    });

    return [...predefinedRows, ...sharedExternalRows, ...customIndividualRows];
  }, [selectedCompany, distributionExpenses, distributionDefaults, individualExpenses, roiSummary]);

  // Grand Totals
  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc.distAmount += r.distAmount;
        acc.calculatedShare += r.calculatedShare;
        acc.individualAmount += r.individualAmount;
        acc.totalCost += r.totalCost;
        return acc;
      },
      { distAmount: 0, calculatedShare: 0, individualAmount: 0, totalCost: 0 }
    );
  }, [rows]);

  // ROI calculations
  const tradeVal = parseFloat(tradeValInput) || 0;
  const invoiceVal = parseFloat(invoiceValInput) || 0;
  const marginAmount = tradeVal - invoiceVal;
  const marginRate = invoiceVal > 0 ? ((tradeVal - invoiceVal) / invoiceVal) * 100 : 0;
  const passOnVal = parseFloat(passOnInput) || 0;
  const netSupport = roiSummary?.supportItems.reduce((sum, item) => sum + item.amount, 0) || 0;
  const positiveSupport = roiSummary?.supportItems.filter(i => i.amount > 0).reduce((sum, item) => sum + item.amount, 0) || 0;
  const supportDeductionsAmount = Math.abs(
    roiSummary?.supportItems.filter(i => i.amount < 0).reduce((sum, i) => sum + i.amount, 0) || 0
  );
  const totalMargin = marginAmount - passOnVal + positiveSupport - supportDeductionsAmount;
  const totalExpense = totals.totalCost;
  const saving = totalMargin - totalExpense;
  const investmentVal = parseFloat(investmentInput) || 0;
  const roiPercent = investmentVal > 0 ? (saving / investmentVal) * 100 : (invoiceVal > 0 ? (saving / invoiceVal) * 100 : 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href={`/companies/${selectedCompanyId || ""}`} className="text-sm font-medium text-slate-500 hover:underline mb-2 inline-block">
          &larr; Back to Company Dashboard
        </Link>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="text-4xl">🏢</span>
            <div>
              <h1 className="text-3xl font-black text-slate-900 tracking-tight">Company Expenses & ROI</h1>
              <p className="text-slate-500 font-medium">Manage percentage splits, direct costs, and monthly profit & loss</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex flex-col">
              <label className="text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Select Company</label>
              <select
                value={selectedCompanyId}
                onChange={e => handleCompanyChange(e.target.value)}
                className="p-2 border border-slate-300 rounded font-bold shadow-sm bg-slate-50"
              >
                {companies.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col">
              <label className="text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Select Month</label>
              <input
                type="month"
                value={monthStr}
                onChange={e => setMonthStr(e.target.value)}
                className="p-2 border border-slate-300 rounded font-bold shadow-sm bg-slate-50"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tab Switcher & Export */}
      {selectedCompany && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab("expenses")}
              className={`px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${activeTab === "expenses" ? "bg-slate-900 text-white shadow-md" : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"}`}
            >
              <span>📊</span> Expense Breakdown
            </button>
            <button
              onClick={() => setActiveTab("roi")}
              className={`px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${activeTab === "roi" ? "bg-gradient-to-r from-blue-600 to-emerald-600 text-white shadow-md" : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"}`}
            >
              <span>📈</span> ROI & Profit Summary
            </button>
          </div>

          <button
            onClick={() => {
              exportToPDF({
                title: `${selectedCompany.name} (${selectedCompany.code}) - Expense & P&L Statement`,
                subtitle: `Month: ${monthStr} | Split Share: ${selectedCompany.expensePercentage}%`,
                filename: `company_expenses_${selectedCompany.code}_${monthStr}.pdf`,
                head: [["S.No", "Expense Category", "Distribution Amount", "Calculated Share", "Individual Direct Exp", "Final Company Expense"]],
                body: rows.map(r => [
                  String(r.sNo),
                  r.category,
                  r.distAmount !== 0 ? r.distAmount.toLocaleString() : "-",
                  r.calculatedShare !== 0 ? Math.round(r.calculatedShare).toLocaleString() : "-",
                  r.individualAmount !== 0 ? r.individualAmount.toLocaleString() : "-",
                  Math.round(r.totalCost).toLocaleString() + " RS"
                ]),
                foot: [[
                  "", "TOTAL EXPENSES",
                  totals.distAmount.toLocaleString(),
                  Math.round(totals.calculatedShare).toLocaleString(),
                  totals.individualAmount.toLocaleString(),
                  Math.round(totals.totalCost).toLocaleString() + " RS"
                ]],
                stats: [
                  { label: "Total Company Expenses", value: `${Math.round(totals.totalCost).toLocaleString()} RS` },
                  { label: "Total Margin Amount", value: `${Math.round(totalMargin).toLocaleString()} RS` },
                  { label: "Net Profit / Saving", value: `${Math.round(saving).toLocaleString()} RS` }
                ]
              });
            }}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer"
          >
            <span>📄</span> Export Sheet PDF
          </button>
        </div>
      )}

      {selectedCompany && activeTab === "expenses" && (
        <div className="grid grid-cols-1 gap-6 animate-fadeIn">
          {/* Main Table Card */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h2 className="font-black text-slate-800 text-base">{selectedCompany.name} Expenses breakdown</h2>
                <p className="text-xs text-slate-500 mt-0.5">Fixed Share Percentage: <strong>{selectedCompany.expensePercentage}%</strong></p>
              </div>
              <span className="text-sm font-bold bg-blue-50 text-blue-700 py-1 px-3 rounded-full border border-blue-200">
                Split share: {selectedCompany.expensePercentage}%
              </span>
            </div>
            {loading ? (
              <div className="p-10 text-center text-slate-500 font-bold">Loading report...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
                  <thead>
                    <tr className="bg-slate-100/80 text-xs font-black text-slate-500 text-center border-b border-slate-200">
                      <th colSpan={2} className="border-r border-slate-200"></th>
                      <th colSpan={2} className="bg-purple-50 text-purple-950 p-2 border-r border-slate-200">Shared Distribution Split</th>
                      <th colSpan={2} className="bg-emerald-50 text-emerald-950 p-2">Company Costs</th>
                    </tr>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                      <th className="p-3 w-16 text-center border-r border-slate-200">S.No</th>
                      <th className="p-3 border-r border-slate-200">Expense Head</th>
                      <th className="p-3 text-right bg-purple-50/30 text-purple-900 border-r border-slate-200 w-48">Total Dist Expense (Rs.)</th>
                      <th className="p-3 text-right bg-purple-50/30 text-purple-900 border-r border-slate-200 w-44">Calculated Share (Rs.)</th>
                      <th className="p-3 text-right bg-emerald-50/30 text-emerald-950 border-r border-slate-200 w-48">Direct Individual Exp (Rs.)</th>
                      <th className="p-3 text-right bg-emerald-100 text-emerald-950 w-48 text-base">Total Cost (Rs.)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map(row => {
                      const isEditing = editDesc === row.category;

                      return (
                        <tr key={row.category} className={`hover:bg-slate-50 transition-colors ${!row.isPredefined ? "bg-amber-50/20 font-medium" : ""}`}>
                          <td className="p-3 text-center text-slate-500 font-mono font-semibold border-r border-slate-100">{row.sNo}</td>
                          <td className="p-3 font-bold text-slate-900 border-r border-slate-100 flex items-center justify-between">
                            <span>{row.category}</span>
                            {!row.isPredefined && !row.isSharedExternal && row.id && (
                              <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-bold uppercase">Direct Custom</span>
                            )}
                            {row.isSharedExternal && (
                              <span className="text-[10px] bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded font-bold uppercase">Shared External</span>
                            )}
                          </td>
                          <td className="p-3 text-right font-mono text-purple-900 bg-purple-50/10 border-r border-slate-100">
                            {row.distAmount !== 0 ? row.distAmount.toLocaleString() : "-"}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-purple-950 bg-purple-50/20 border-r border-slate-100">
                            {row.calculatedShare !== 0 ? Math.round(row.calculatedShare).toLocaleString() : "-"}
                          </td>
                          
                          {/* Direct Individual Exp Editable Cell */}
                          <td className="p-0 border-r border-slate-100 text-right bg-emerald-50/10 relative group">
                            {isEditing ? (
                              <input
                                type="number"
                                className="p-3 font-bold font-mono bg-white outline-none w-full border-l border-slate-200 text-right text-emerald-950"
                                autoFocus
                                value={editVal}
                                onChange={e => setEditVal(e.target.value)}
                                onBlur={() => handleSaveIndividualExpense(row.category)}
                                onKeyDown={e => e.key === 'Enter' && handleSaveIndividualExpense(row.category)}
                              />
                            ) : (
                              <div
                                className="p-3 font-bold font-mono cursor-pointer hover:bg-emerald-100/50 w-full text-emerald-900"
                                onClick={() => {
                                  setEditDesc(row.category);
                                  setEditVal(row.individualAmount === 0 ? "" : row.individualAmount.toString());
                                }}
                              >
                                {row.individualAmount !== 0 ? row.individualAmount.toLocaleString() : "-"}
                              </div>
                            )}
                          </td>

                          <td className="p-3 text-right font-black font-mono bg-emerald-100/60 text-emerald-950 text-base">
                            {row.totalCost !== 0 ? Math.round(row.totalCost).toLocaleString() : "-"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="border-t-4 border-slate-800 bg-slate-50 text-sm font-black text-right">
                    <tr>
                      <td colSpan={2} className="p-4 border-r border-slate-100 uppercase text-center text-slate-800">Total</td>
                      <td className="p-4 border-r border-slate-100 font-mono text-purple-900">
                        {totals.distAmount.toLocaleString()}
                      </td>
                      <td className="p-4 border-r border-slate-100 font-mono text-purple-950 text-base">
                        {Math.round(totals.calculatedShare).toLocaleString()}
                      </td>
                      <td className="p-4 border-r border-slate-100 font-mono text-emerald-900 text-base">
                        {totals.individualAmount.toLocaleString()}
                      </td>
                      <td className="p-4 font-mono text-emerald-950 bg-emerald-200 text-lg">
                        {Math.round(totals.totalCost).toLocaleString()}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>

          {/* Add Direct Custom Expense Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-lg font-black text-slate-900 mb-1">Add Company-Specific Direct Expense</h3>
            <p className="text-xs text-slate-500 mb-4">Add customized one-off expenses for {selectedCompany.name} that are not part of shared distribution.</p>
            
            <form onSubmit={handleAddCustomExpense} className="flex flex-wrap gap-4 items-end">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Expense Description</label>
                <input
                  type="text"
                  placeholder="e.g. SPECIAL PROMOTION BILL"
                  value={customDesc}
                  onChange={e => setCustomDesc(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-slate-800"
                  required
                />
              </div>
              <div className="w-48">
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Amount (Rs.)</label>
                <input
                  type="number"
                  placeholder="0"
                  value={customAmount}
                  onChange={e => setCustomAmount(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-slate-800"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={savingCustom}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-lg shadow transition-colors disabled:opacity-50"
              >
                {savingCustom ? "Adding..." : "+ Add Expense"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ROI & Profit Summary Tab */}
      {selectedCompany && activeTab === "roi" && (
        <div className="space-y-6 animate-fadeIn">
          {/* Top Highlights KPI Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-gradient-to-br from-blue-500 to-blue-700 text-white p-5 rounded-xl shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider opacity-80">Net Invoice Value</p>
              <h3 className="text-2xl font-black font-mono mt-1">Rs. {invoiceVal.toLocaleString()}</h3>
              <p className="text-[11px] opacity-75 mt-1">Margin Rate: {marginRate.toFixed(2)}%</p>
            </div>
            <div className="bg-gradient-to-br from-purple-500 to-purple-700 text-white p-5 rounded-xl shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider opacity-80">Total Margin</p>
              <h3 className="text-2xl font-black font-mono mt-1">Rs. {Math.round(totalMargin).toLocaleString()}</h3>
              <p className="text-[11px] opacity-75 mt-1">After Pass-On & Support</p>
            </div>
            <div className="bg-gradient-to-br from-amber-500 to-orange-600 text-white p-5 rounded-xl shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider opacity-80">Operating Expense</p>
              <h3 className="text-2xl font-black font-mono mt-1">Rs. {Math.round(totalExpense).toLocaleString()}</h3>
              <p className="text-[11px] opacity-75 mt-1">Auto-linked from sheet</p>
            </div>
            <div className="bg-gradient-to-br from-emerald-500 to-teal-700 text-white p-5 rounded-xl shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider opacity-80">Net Saving / Profit</p>
              <h3 className="text-2xl font-black font-mono mt-1">Rs. {Math.round(saving).toLocaleString()}</h3>
              <p className="text-[11px] opacity-75 mt-1">Final monthly profit</p>
            </div>
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 text-white p-5 rounded-xl shadow-sm border border-slate-700">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-400">ROI %</p>
              <h3 className="text-3xl font-black font-mono mt-1 text-amber-300">{roiPercent.toFixed(2)}%</h3>
              <div className="flex items-center gap-1 mt-1">
                <span className="text-[10px] text-slate-400">Inv:</span>
                <input
                  type="number"
                  value={investmentInput}
                  onChange={e => setInvestmentInput(e.target.value)}
                  onBlur={handleSaveRoiValues}
                  placeholder="Investment"
                  className="w-24 bg-slate-800 border border-slate-600 px-1.5 py-0.5 rounded text-xs font-mono text-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Box: Core P&L Margin Panel (Matched with Excel layout) */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
              <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
                <div>
                  <h3 className="font-black text-lg tracking-wide uppercase">{selectedCompany.code} P&L Sheet</h3>
                  <p className="text-xs text-slate-400 font-medium">{monthStr}</p>
                </div>
                <span className="text-xs bg-slate-800 px-2.5 py-1 rounded font-mono font-bold text-amber-400">ROI: {roiPercent.toFixed(2)}%</span>
              </div>

              <div className="p-6 space-y-4 flex-1">
                {/* Trade Box */}
                <div className="bg-blue-50 border-2 border-blue-400 rounded-lg p-3 text-center">
                  <label className="block text-xs font-black tracking-widest text-blue-900 uppercase mb-1">TRADE VALUE</label>
                  <input
                    type="number"
                    value={tradeValInput}
                    onChange={e => setTradeValInput(e.target.value)}
                    onBlur={handleSaveRoiValues}
                    className="w-full text-center text-2xl font-black font-mono bg-white border border-blue-300 rounded p-1.5 text-blue-950 shadow-inner focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                {/* Margin Rate Badge */}
                <div className="flex justify-center">
                  <span className="bg-rose-100 border border-rose-300 text-rose-900 font-black text-xs px-4 py-1 rounded-full shadow-sm">
                    Margin Rate: {marginRate.toFixed(2)}%
                  </span>
                </div>

                {/* Invoice Box */}
                <div className="bg-emerald-50 border-2 border-emerald-500 rounded-lg p-3 text-center">
                  <label className="block text-xs font-black tracking-widest text-emerald-900 uppercase mb-1">INVICE VALUE</label>
                  <input
                    type="number"
                    value={invoiceValInput}
                    onChange={e => setInvoiceValInput(e.target.value)}
                    onBlur={handleSaveRoiValues}
                    className="w-full text-center text-2xl font-black font-mono bg-white border border-emerald-400 rounded p-1.5 text-emerald-950 shadow-inner focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                {/* Calculation breakdown lines */}
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2.5 font-mono text-sm">
                  <div className="flex justify-between items-center font-bold text-slate-700 pb-2 border-b border-slate-200">
                    <span>MARGIN AMOUNT</span>
                    <span className="text-base text-slate-900">{Math.round(marginAmount).toLocaleString()}</span>
                  </div>

                  <div className="flex justify-between items-center text-rose-700">
                    <span className="font-bold">PASS ON (---)</span>
                    <input
                      type="number"
                      value={passOnInput}
                      onChange={e => setPassOnInput(e.target.value)}
                      onBlur={handleSaveRoiValues}
                      className="w-28 text-right font-bold bg-white border border-rose-200 rounded px-2 py-1 text-rose-900 focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-between items-center text-emerald-700 font-bold">
                    <span>{selectedCompany.code} SUPPORT (++)</span>
                    <span>+{Math.round(positiveSupport).toLocaleString()}</span>
                  </div>

                  {supportDeductionsAmount > 0 && (
                    <div className="flex justify-between items-center text-rose-700 font-bold">
                      <span>SUPPORT DEDUCTIONS (---)</span>
                      <span>-{Math.round(supportDeductionsAmount).toLocaleString()}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-center font-black text-slate-900 pt-2 border-t-2 border-slate-300 text-base">
                    <span>TOTAL MARGIN</span>
                    <span>{Math.round(totalMargin).toLocaleString()}</span>
                  </div>

                  <div className="flex justify-between items-center text-amber-800 font-bold">
                    <span>EXPENCE (---)</span>
                    <span>-{Math.round(totalExpense).toLocaleString()}</span>
                  </div>

                  <div className="flex justify-between items-center font-black text-emerald-900 bg-emerald-100 p-2.5 rounded-lg border border-emerald-300 text-lg mt-2 shadow-sm">
                    <span>SAVING</span>
                    <span>{Math.round(saving).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Box: Company Support Table (CBL SUPPORT) */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
              <div className="bg-slate-100 p-4 border-b border-slate-200 flex justify-between items-center">
                <div>
                  <h3 className="font-black text-slate-800 text-base">{selectedCompany.code} SUPPORT BREAKDOWN</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Claims, order booker subsidies, and deductions</p>
                </div>
                <span className={`font-mono font-black text-sm px-3 py-1 rounded-lg border ${netSupport >= 0 ? "bg-emerald-100 text-emerald-900 border-emerald-300" : "bg-rose-100 text-rose-900 border-rose-300"}`}>
                  Total: Rs. {Math.round(netSupport).toLocaleString()}
                </span>
              </div>

              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                      <th className="p-3 border-r border-slate-200">Head</th>
                      <th className="p-3 text-center border-r border-slate-200 w-20"># (Qty)</th>
                      <th className="p-3 text-right border-r border-slate-200 w-28">@ (Rate)</th>
                      <th className="p-3 text-right border-r border-slate-200 font-black w-32">AMOUNT</th>
                      <th className="p-3 text-center w-16">Act</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {roiSummary?.supportItems.map(item => {
                      const isEditing = editSupportId === item.id;
                      const isPositive = item.amount >= 0;
                      const isOrderBooker = item.head.toUpperCase() === "ORDER BOOKER";

                      return (
                        <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                          <td className="p-3 font-bold text-slate-900 border-r border-slate-100">
                            {isOrderBooker ? (
                              <span className="flex items-center gap-2">
                                {item.head}
                                <span className="text-[10px] bg-teal-100 text-teal-800 px-1.5 py-0.5 rounded font-bold uppercase border border-teal-200">Auto Synced</span>
                              </span>
                            ) : isEditing ? (
                              <input
                                type="text"
                                value={editSupportHead}
                                onChange={e => setEditSupportHead(e.target.value)}
                                className="w-full p-1 border rounded text-xs font-bold"
                              />
                            ) : (
                              <span onClick={() => handleStartEditSupport(item)} className="cursor-pointer hover:underline block">
                                {item.head}
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-center font-mono font-semibold border-r border-slate-100">
                            {isOrderBooker ? (
                              <span className="block text-slate-700">{item.qty}</span>
                            ) : isEditing ? (
                              <input
                                type="number"
                                value={editSupportQty}
                                onChange={e => setEditSupportQty(e.target.value)}
                                className="w-16 p-1 border rounded text-center text-xs font-mono"
                              />
                            ) : (
                              <span onClick={() => handleStartEditSupport(item)} className="cursor-pointer block">
                                {item.qty}
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-right font-mono border-r border-slate-100">
                            {isOrderBooker ? (
                              <span className="block text-slate-700">{item.rate !== 0 ? item.rate.toLocaleString() : "-"}</span>
                            ) : isEditing ? (
                              <input
                                type="number"
                                value={editSupportRate}
                                onChange={e => setEditSupportRate(e.target.value)}
                                className="w-24 p-1 border rounded text-right text-xs font-mono"
                              />
                            ) : (
                              <span onClick={() => handleStartEditSupport(item)} className="cursor-pointer block">
                                {item.rate !== 0 ? item.rate.toLocaleString() : "-"}
                              </span>
                            )}
                          </td>
                          <td className={`p-3 text-right font-black font-mono border-r border-slate-100 ${isPositive ? (item.amount > 0 ? "bg-emerald-50 text-emerald-900" : "text-slate-600") : "bg-rose-50 text-rose-900"}`}>
                            {item.amount.toLocaleString()}
                          </td>
                          <td className="p-3 text-center">
                            {isOrderBooker ? (
                              <span title="Automatically synced from Booker Salaries" className="text-slate-400">🔒</span>
                            ) : isEditing ? (
                              <button
                                onClick={() => handleSaveSupport(item)}
                                className="text-xs font-bold text-emerald-600 hover:text-emerald-800"
                              >
                                Save
                              </button>
                            ) : (
                              <button
                                onClick={() => handleDeleteSupport(item.id)}
                                className="text-slate-400 hover:text-rose-600 transition-colors"
                              >
                                🗑️
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Add new support row form */}
              <div className="p-4 bg-slate-50 border-t border-slate-200">
                <form onSubmit={handleAddSupportItem} className="flex flex-wrap gap-2 items-center">
                  <input
                    type="text"
                    placeholder="New head (e.g. EXTRA CLAIM)"
                    value={newSupportHead}
                    onChange={e => setNewSupportHead(e.target.value)}
                    className="flex-1 p-2 border border-slate-300 rounded text-xs font-medium focus:outline-none"
                    required
                  />
                  <input
                    type="number"
                    step="any"
                    placeholder="#"
                    value={newSupportQty}
                    onChange={e => setNewSupportQty(e.target.value)}
                    className="w-16 p-2 border border-slate-300 rounded text-xs font-mono text-center focus:outline-none"
                  />
                  <input
                    type="number"
                    step="any"
                    placeholder="@ Rate"
                    value={newSupportRate}
                    onChange={e => setNewSupportRate(e.target.value)}
                    className="w-24 p-2 border border-slate-300 rounded text-xs font-mono text-right focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded shadow transition-colors"
                  >
                    + Add Row
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
