"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { getBookerSalaries, upsertBookerSalary, updateCompanyKgSettings } from "./actions";
import { exportToPDF } from "@/lib/pdfExport";

type Company = {
  id: string;
  name: string;
  code: string;
  enableKgIncentive?: boolean;
  gtRate?: number;
  wsRate?: number;
};

type OrderBooker = {
  id: string;
  name: string;
  baseSalary: number;
  creditBalance: number;
};

type SalaryRecord = {
  bookerId: string;
  ledgerPage: string;
  fixedSalary: number;
  attendance: number;
  netSalary: number;
  creditAmount: number;
  gtKg?: number;
  wsKg?: number;
  companyIncentive?: number;
  mobileAllowance?: number;
};

export default function BookerSalariesClient({ companyId }: { companyId: string }) {
  const [monthStr, setMonthStr] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}`;
  });

  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState<Company | null>(null);
  const [bookers, setBookers] = useState<OrderBooker[]>([]);
  const [salaries, setSalaries] = useState<SalaryRecord[]>([]);

  // Rate inputs local state
  const [gtRateInput, setGtRateInput] = useState("0.30");
  const [wsRateInput, setWsRateInput] = useState("0.15");

  // Inline editing states
  const [editBookerId, setEditBookerId] = useState<string | null>(null);
  const [editField, setEditField] = useState<string | null>(null);
  const [editVal, setEditVal] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await getBookerSalaries(companyId, monthStr);
      setCompany(data.company);
      setBookers(data.bookers);
      setSalaries(data.salaries);
      if (data.company) {
        setGtRateInput((data.company.gtRate !== undefined ? data.company.gtRate : 0.30).toString());
        setWsRateInput((data.company.wsRate !== undefined ? data.company.wsRate : 0.15).toString());
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [monthStr]);

  const handleToggleKgIncentive = async () => {
    if (!company) return;
    setLoading(true);
    const nextVal = !company.enableKgIncentive;
    await updateCompanyKgSettings(company.id, { enableKgIncentive: nextVal });
    await loadData();
  };

  const handleSaveRates = async (gt: number, ws: number) => {
    if (!company) return;
    setLoading(true);
    await updateCompanyKgSettings(company.id, { gtRate: gt, wsRate: ws });
    await loadData();
  };

  const handleSaveField = async (
    bookerId: string, 
    field: string,
    nextCell?: { bookerId: string; field: string; val: string }
  ) => {
    setLoading(true);
    try {
      const updateData: any = {
        bookerId,
        month: monthStr
      };

      if (field === "ledgerPage") {
        updateData.ledgerPage = editVal;
      } else if (field === "fixedSalary") {
        const val = parseFloat(editVal) || 0;
        updateData.fixedSalary = val;
        updateData.netSalary = val;
      } else if (field === "attendance") {
        updateData.attendance = parseFloat(editVal) || 0;
      } else if (field === "netSalary") {
        updateData.netSalary = parseFloat(editVal) || 0;
      } else if (field === "creditAmount") {
        updateData.creditAmount = parseFloat(editVal) || 0;
      } else if (field === "gtKg") {
        updateData.gtKg = parseFloat(editVal) || 0;
      } else if (field === "wsKg") {
        updateData.wsKg = parseFloat(editVal) || 0;
      } else if (field === "companyIncentive") {
        updateData.companyIncentive = parseFloat(editVal) || 0;
      }

      await upsertBookerSalary(updateData);
      await loadData();
    } catch (e) {
      console.error(e);
    }
    if (nextCell) {
      setEditBookerId(nextCell.bookerId);
      setEditField(nextCell.field);
      setEditVal(nextCell.val);
    } else {
      setEditBookerId(null);
      setEditField(null);
    }
  };

  // Compile rows
  const rows = useMemo(() => {
    const [yr, mo] = monthStr.split("-").map(Number);
    const daysInMonth = yr && mo ? new Date(yr, mo, 0).getDate() : 30;

    const gtRate = company?.gtRate !== undefined ? company.gtRate : 0.30;
    const wsRate = company?.wsRate !== undefined ? company.wsRate : 0.15;

    return bookers.map((b, idx) => {
      const sal = salaries.find(s => s.bookerId === b.id);
      
      const ledgerPage = sal ? sal.ledgerPage : "";
      const fixedSalary = sal ? sal.fixedSalary : (b.baseSalary || 0);
      const attendance = sal ? sal.attendance : daysInMonth;
      const netSalary = sal ? sal.netSalary : (b.baseSalary || 0);
      const creditBalance = sal ? sal.creditAmount : b.creditBalance;

      const gtKg = sal ? (sal.gtKg || 0) : 0;
      const wsKg = sal ? (sal.wsKg || 0) : 0;
      const companyIncentive = sal ? (sal.companyIncentive || 0) : 0;

      const kgInc = Math.round(((gtKg * gtRate) + (wsKg * wsRate)) * 100) / 100;
      const totalSalary = Math.round((netSalary + kgInc + companyIncentive) * 100) / 100;

      return {
        sNo: idx + 1,
        bookerId: b.id,
        name: b.name,
        ledgerPage,
        fixedSalary,
        attendance,
        netSalary,
        creditBalance,
        gtKg,
        wsKg,
        kgInc,
        companyIncentive,
        totalSalary
      };
    });
  }, [bookers, salaries, monthStr, company]);

  // Grand Totals
  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc.fixedSalary += r.fixedSalary;
        acc.netSalary += r.netSalary;
        acc.gtKg += r.gtKg;
        acc.wsKg += r.wsKg;
        acc.kgInc += r.kgInc;
        acc.companyIncentive += r.companyIncentive;
        acc.totalSalary += r.totalSalary;
        return acc;
      },
      {
        fixedSalary: 0,
        netSalary: 0,
        gtKg: 0,
        wsKg: 0,
        kgInc: 0,
        companyIncentive: 0,
        totalSalary: 0
      }
    );
  }, [rows]);

  const isKgEnabled = Boolean(company?.enableKgIncentive);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href={`/companies/${companyId}`} className="text-sm font-medium text-slate-500 hover:underline mb-2 inline-block">
          &larr; Back to Company Dashboard
        </Link>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="text-4xl">💼</span>
            <div>
              <h1 className="text-3xl font-black text-slate-900 tracking-tight">
                {company ? `${company.name} ` : ""}Booker Salaries
              </h1>
              <p className="text-slate-500 font-medium">Enter ledger page #, base salary, attendance, and commission incentives</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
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

      {/* KG Incentive Control Panel */}
      {company && (
        <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 p-4 rounded-xl border border-amber-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500 text-white rounded-xl text-xl shadow">⚖️</div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-slate-800 text-base">KG Incentive System</h3>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider ${isKgEnabled ? "bg-emerald-500 text-white shadow-sm" : "bg-slate-200 text-slate-600"}`}>
                  {isKgEnabled ? "Enabled" : "Disabled"}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">Calculate General Trade (GT) & Wholesale (WS) kilo commissions and add them directly to booker salaries.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
            {isKgEnabled && (
              <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-amber-300 shadow-sm">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-600">GT Rate:</span>
                  <input
                    type="number"
                    step="0.01"
                    value={gtRateInput}
                    onChange={e => setGtRateInput(e.target.value)}
                    onBlur={() => handleSaveRates(parseFloat(gtRateInput) || 0, parseFloat(wsRateInput) || 0)}
                    className="w-16 p-1 text-xs font-bold font-mono border border-slate-300 rounded text-center bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                  <span className="text-xs font-bold text-slate-400">Rs/kg</span>
                </div>
                <span className="text-slate-300 font-bold">|</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-600">WS Rate:</span>
                  <input
                    type="number"
                    step="0.01"
                    value={wsRateInput}
                    onChange={e => setWsRateInput(e.target.value)}
                    onBlur={() => handleSaveRates(parseFloat(gtRateInput) || 0, parseFloat(wsRateInput) || 0)}
                    className="w-16 p-1 text-xs font-bold font-mono border border-slate-300 rounded text-center bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                  <span className="text-xs font-bold text-slate-400">Rs/kg</span>
                </div>
              </div>
            )}

            <button
              onClick={handleToggleKgIncentive}
              className={`px-4 py-2 rounded-lg font-bold text-xs shadow transition-all whitespace-nowrap ${isKgEnabled ? "bg-slate-800 hover:bg-slate-900 text-white" : "bg-amber-600 hover:bg-amber-700 text-white"}`}
            >
              {isKgEnabled ? "Disable System" : "Enable System"}
            </button>
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-slate-800 text-base">Salaries Sheet ({monthStr})</h2>
            <p className="text-xs text-slate-500 mt-0.5">Click any cell to edit inline. Changes auto-save on blur or press Enter.</p>
          </div>
          <button
            onClick={() => {
              exportToPDF({
                title: `${company?.name || "Company"} - Order Booker Salaries Sheet (${monthStr})`,
                filename: `booker_salaries_${company?.code || "comp"}_${monthStr}.pdf`,
                head: [["S.No", "Booker Name", "Fixed Salary", "Attendance", "Net Salary", "KG Inc.", "Co. Inc.", "Total Salary"]],
                body: rows.map(r => [
                  String(r.sNo),
                  r.name,
                  r.fixedSalary.toLocaleString(),
                  String(r.attendance),
                  r.netSalary.toLocaleString(),
                  r.kgInc.toLocaleString(),
                  r.companyIncentive.toLocaleString(),
                  `${r.totalSalary.toLocaleString()} RS`
                ]),
                foot: [["TOTAL", "-", totals.fixedSalary.toLocaleString(), "-", totals.netSalary.toLocaleString(), totals.kgInc.toLocaleString(), totals.companyIncentive.toLocaleString(), `${totals.totalSalary.toLocaleString()} RS`]],
                stats: [
                  { label: "Total Bookers", value: `${rows.length}` },
                  { label: "Net Total Payroll", value: `${totals.totalSalary.toLocaleString()} RS` }
                ]
              });
            }}
            className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 text-white px-4 py-2 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer"
          >
            <span>📄</span> Export PDF
          </button>
        </div>

        {loading ? (
          <div className="p-10 text-center text-slate-500 font-bold">Loading salaries...</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-slate-400 font-medium">No order bookers registered for this company.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-300 text-slate-700 font-bold">
                  <th className="p-3 w-14 text-center border-r border-slate-200">S.No</th>
                  <th className="p-3 border-r border-slate-200">Name</th>
                  <th className="p-3 text-center border-r border-slate-200 w-24">page #</th>
                  <th className="p-3 text-right bg-emerald-50/30 text-emerald-950 border-r border-slate-200 w-36">Fixed</th>
                  <th className="p-3 text-center bg-emerald-50/30 text-emerald-950 border-r border-slate-200 w-24">ATENDICE</th>
                  <th className="p-3 text-right bg-blue-50/50 text-blue-950 border-r border-slate-200 w-36">NET</th>
                  
                  {isKgEnabled && (
                    <>
                      <th className="p-3 text-right bg-amber-50/50 text-amber-950 border-r border-slate-200 w-32">GT KG</th>
                      <th className="p-3 text-right bg-amber-50/50 text-amber-950 border-r border-slate-200 w-32">WS KG</th>
                      <th className="p-3 text-right bg-amber-100/60 text-amber-950 border-r border-slate-200 font-black w-36">KG INC</th>
                      <th className="p-3 text-right bg-purple-50/50 text-purple-950 border-r border-slate-200 w-36">CO INC DM</th>
                      <th className="p-3 text-right bg-emerald-100 text-emerald-950 border-r border-slate-200 font-black text-base w-40">TOTAL</th>
                    </>
                  )}

                  <th className="p-3 text-right bg-slate-50 border-r border-slate-200 w-40">CREDIT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, rowIdx) => {
                  const editableFields = [
                    "ledgerPage", "fixedSalary", "attendance", "netSalary",
                    ...(isKgEnabled ? ["gtKg", "wsKg", "companyIncentive"] : []),
                    "creditAmount"
                  ];

                  const getRowValStr = (targetRow: any, fld: string) => {
                    const rawVal = fld === "creditAmount" ? targetRow.creditBalance : targetRow[fld];
                    return rawVal === 0 || rawVal === "0" ? "" : String(rawVal || "");
                  };

                  const renderEditableCell = (field: string, val: string | number, align: "left" | "center" | "right", isMono = false, textColor = "text-slate-800") => {
                    const isEditing = editBookerId === row.bookerId && editField === field;
                    
                    let displayValue = val;
                    if (typeof val === "number") {
                      displayValue = val !== 0 ? val.toLocaleString() : "-";
                    }

                    return (
                      <td className={`p-0 border-r border-slate-100 text-${align} relative group`}>
                        {isEditing ? (
                          <input
                            type={typeof val === "number" ? "number" : "text"}
                            className={`p-3 font-bold bg-white ring-2 ring-indigo-500 outline-none w-full border-l border-slate-200 text-${align} ${isMono ? "font-mono" : ""}`}
                            autoFocus
                            value={editVal}
                            onChange={e => setEditVal(e.target.value)}
                            onBlur={() => handleSaveField(row.bookerId, field)}
                            onKeyDown={e => {
                              if (e.key === "Escape") {
                                e.preventDefault();
                                setEditBookerId(null);
                                setEditField(null);
                                return;
                              }
                              if (e.key === "Enter" || e.key === "ArrowDown") {
                                e.preventDefault();
                                if (rowIdx + 1 < rows.length) {
                                  const nextRow = rows[rowIdx + 1];
                                  handleSaveField(row.bookerId, field, { bookerId: nextRow.bookerId, field, val: getRowValStr(nextRow, field) });
                                } else {
                                  handleSaveField(row.bookerId, field);
                                }
                              } else if (e.key === "ArrowUp") {
                                e.preventDefault();
                                if (rowIdx - 1 >= 0) {
                                  const prevRow = rows[rowIdx - 1];
                                  handleSaveField(row.bookerId, field, { bookerId: prevRow.bookerId, field, val: getRowValStr(prevRow, field) });
                                } else {
                                  handleSaveField(row.bookerId, field);
                                }
                              } else if (e.key === "Tab") {
                                e.preventDefault();
                                const currFldIdx = editableFields.indexOf(field);
                                if (!e.shiftKey) {
                                  if (currFldIdx + 1 < editableFields.length) {
                                    const nextFld = editableFields[currFldIdx + 1];
                                    handleSaveField(row.bookerId, field, { bookerId: row.bookerId, field: nextFld, val: getRowValStr(row, nextFld) });
                                  } else if (rowIdx + 1 < rows.length) {
                                    const nextRow = rows[rowIdx + 1];
                                    const nextFld = editableFields[0];
                                    handleSaveField(row.bookerId, field, { bookerId: nextRow.bookerId, field: nextFld, val: getRowValStr(nextRow, nextFld) });
                                  } else {
                                    handleSaveField(row.bookerId, field);
                                  }
                                } else {
                                  if (currFldIdx - 1 >= 0) {
                                    const prevFld = editableFields[currFldIdx - 1];
                                    handleSaveField(row.bookerId, field, { bookerId: row.bookerId, field: prevFld, val: getRowValStr(row, prevFld) });
                                  } else if (rowIdx - 1 >= 0) {
                                    const prevRow = rows[rowIdx - 1];
                                    const prevFld = editableFields[editableFields.length - 1];
                                    handleSaveField(row.bookerId, field, { bookerId: prevRow.bookerId, field: prevFld, val: getRowValStr(prevRow, prevFld) });
                                  } else {
                                    handleSaveField(row.bookerId, field);
                                  }
                                }
                              }
                            }}
                          />
                        ) : (
                          <div
                            className={`p-3 font-bold cursor-pointer hover:bg-slate-100 w-full ${isMono ? "font-mono" : ""} ${textColor}`}
                            onClick={() => {
                              setEditBookerId(row.bookerId);
                              setEditField(field);
                              setEditVal(val.toString() === "0" ? "" : val.toString());
                            }}
                          >
                            {displayValue}
                          </div>
                        )}
                      </td>
                    );
                  };

                  return (
                    <tr key={row.bookerId} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 text-center text-slate-500 font-mono font-semibold border-r border-slate-100">{row.sNo}</td>
                      <td className="p-3 font-bold text-slate-900 border-r border-slate-100">{row.name}</td>
                      
                      {renderEditableCell("ledgerPage", row.ledgerPage, "center")}
                      {renderEditableCell("fixedSalary", row.fixedSalary, "right", true, "text-emerald-700")}
                      {renderEditableCell("attendance", row.attendance, "center", true, "text-slate-900")}
                      {renderEditableCell("netSalary", row.netSalary, "right", true, "text-blue-900")}

                      {isKgEnabled && (
                        <>
                          {renderEditableCell("gtKg", row.gtKg, "right", true, "text-amber-900")}
                          {renderEditableCell("wsKg", row.wsKg, "right", true, "text-amber-900")}
                          <td className="p-3 text-right font-black font-mono bg-amber-50/30 text-amber-950 border-r border-slate-100">
                            {row.kgInc !== 0 ? row.kgInc.toLocaleString() : "-"}
                          </td>
                          {renderEditableCell("companyIncentive", row.companyIncentive, "right", true, "text-purple-900")}
                          <td className="p-3 text-right font-black font-mono bg-emerald-50 text-emerald-950 text-base border-r border-slate-100">
                            {row.totalSalary !== 0 ? row.totalSalary.toLocaleString() : "-"}
                          </td>
                        </>
                      )}

                      {renderEditableCell("creditAmount", row.creditBalance, "right", true, "text-slate-600")}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-4 border-slate-800 bg-slate-50 text-sm font-black text-right">
                <tr>
                  <td colSpan={2} className="p-4 border-r border-slate-100 uppercase text-center text-slate-800">Total</td>
                  <td className="border-r border-slate-100"></td>
                  <td className="p-4 border-r border-slate-100 bg-emerald-50 text-emerald-950 font-black font-mono text-base">
                    {totals.fixedSalary.toLocaleString()}
                  </td>
                  <td className="border-r border-slate-100"></td>
                  <td className="p-4 border-r border-slate-100 bg-blue-100 text-blue-950 font-black font-mono text-base">
                    {totals.netSalary.toLocaleString()}
                  </td>

                  {isKgEnabled && (
                    <>
                      <td className="p-4 border-r border-slate-100 bg-amber-50 text-amber-950 font-black font-mono text-sm">
                        {totals.gtKg.toLocaleString()}
                      </td>
                      <td className="p-4 border-r border-slate-100 bg-amber-50 text-amber-950 font-black font-mono text-sm">
                        {totals.wsKg.toLocaleString()}
                      </td>
                      <td className="p-4 border-r border-slate-100 bg-amber-100 text-amber-950 font-black font-mono text-base">
                        {totals.kgInc.toLocaleString()}
                      </td>
                      <td className="p-4 border-r border-slate-100 bg-purple-50 text-purple-950 font-black font-mono text-sm">
                        {totals.companyIncentive.toLocaleString()}
                      </td>
                      <td className="p-4 border-r border-slate-100 bg-emerald-200 text-emerald-950 font-black font-mono text-lg">
                        {totals.totalSalary.toLocaleString()}
                      </td>
                    </>
                  )}

                  <td className="border-r border-slate-100"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
