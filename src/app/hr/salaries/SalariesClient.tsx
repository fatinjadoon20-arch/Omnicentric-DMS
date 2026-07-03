"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { getSalariesData, saveAdvance, saveCurrentSalary, updateEmployeeDetails } from "./actions";
import { exportToPDF } from "@/lib/pdfExport";

type Employee = { id: string; name: string; designation: string; baseSalary: number; };
type Attendance = { bookerId: string; shifts: number; };
type Advance = { bookerId: string; amount: number; };
type MonthlySal = { bookerId: string; baseSalary: number; };

export default function SalariesClient() {
  const [monthStr, setMonthStr] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}`;
  });

  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [advances, setAdvances] = useState<Advance[]>([]);
  const [prevSalaries, setPrevSalaries] = useState<MonthlySal[]>([]);
  const [currentSalaries, setCurrentSalaries] = useState<MonthlySal[]>([]);
  const [daysInMonth, setDaysInMonth] = useState(30);

  const [editSalaryId, setEditSalaryId] = useState<string | null>(null);
  const [editSalaryValue, setEditSalaryValue] = useState("");
  
  const [editAdvanceId, setEditAdvanceId] = useState<string | null>(null);
  const [editAdvanceValue, setEditAdvanceValue] = useState("");

  const [editEmpId, setEditEmpId] = useState<string | null>(null);
  const [editEmpName, setEditEmpName] = useState("");
  const [editEmpDesignation, setEditEmpDesignation] = useState("");

  const [editIncDecId, setEditIncDecId] = useState<string | null>(null);
  const [editIncDecValue, setEditIncDecValue] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await getSalariesData(monthStr);
      setEmployees(data.employees);
      setAttendance(data.attendance);
      setAdvances(data.advances);
      setPrevSalaries(data.prevSalaries);
      setCurrentSalaries(data.currentSalaries);
      setDaysInMonth(data.daysInMonth);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [monthStr]);

  const rows = useMemo(() => {
    return employees.map(emp => {
      const pastVal = prevSalaries.find(s => s.bookerId === emp.id)?.baseSalary || emp.baseSalary;
      const copyVal = currentSalaries.find(s => s.bookerId === emp.id)?.baseSalary || emp.baseSalary;
      
      const totalShifts = attendance.filter(a => a.bookerId === emp.id).reduce((sum, a) => sum + a.shifts, 0);
      const totalAdvances = advances.filter(a => a.bookerId === emp.id).reduce((sum, a) => sum + a.amount, 0);

      const earned = (copyVal / daysInMonth) * totalShifts;
      const balance = earned - totalAdvances;

      // "round it to most suitable number" - negative -> 0, else round to nearest 10
      let roundVal = 0;
      if (balance > 0) {
        roundVal = Math.round(balance / 10) * 10;
      }

      return {
        id: emp.id,
        designation: emp.designation,
        name: emp.name,
        pastVal,
        copyVal,
        totalShifts,
        totalAdvances,
        balance,
        roundVal
      };
    });
  }, [employees, prevSalaries, currentSalaries, attendance, advances, daysInMonth]);

  const handleSaveSalary = async (empId: string, nextEmp?: { id: string; val: string }) => {
    const val = parseFloat(editSalaryValue);
    if (!isNaN(val)) {
      setLoading(true);
      await saveCurrentSalary(empId, monthStr, val);
      await loadData();
    }
    if (nextEmp) {
      setEditSalaryId(nextEmp.id);
      setEditSalaryValue(nextEmp.val);
    } else {
      setEditSalaryId(null);
    }
  };

  const handleSaveAdvance = async (empId: string) => {
    const val = parseFloat(editAdvanceValue);
    if (!isNaN(val) && val !== 0) {
      setLoading(true);
      await saveAdvance(empId, monthStr, val);
      await loadData();
    }
    setEditAdvanceId(null);
  };

  const handleSaveEmployee = async (empId: string) => {
    if (editEmpName.trim()) {
      setLoading(true);
      await updateEmployeeDetails(empId, editEmpName.trim(), editEmpDesignation.trim());
      await loadData();
    }
    setEditEmpId(null);
  };

  const handleSaveIncDec = async (empId: string, pastVal: number, nextEmp?: { id: string; val: string }) => {
    const val = parseFloat(editIncDecValue);
    if (!isNaN(val)) {
      setLoading(true);
      await saveCurrentSalary(empId, monthStr, pastVal + val);
      await loadData();
    }
    if (nextEmp) {
      setEditIncDecId(nextEmp.id);
      setEditIncDecValue(nextEmp.val);
    } else {
      setEditIncDecId(null);
    }
  };

  // Grand totals
  const totalPast = rows.reduce((s, r) => s + r.pastVal, 0);
  const totalCopy = rows.reduce((s, r) => s + r.copyVal, 0);
  const totalIncDec = rows.reduce((s, r) => s + (r.copyVal - r.pastVal), 0);
  const totalBalance = rows.reduce((s, r) => s + (r.balance > 0 ? r.balance : 0), 0);
  const totalRound = rows.reduce((s, r) => s + r.roundVal, 0);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/" className="text-sm font-medium text-slate-500 hover:underline mb-2 inline-block">
          &larr; Back to Dashboard
        </Link>
        <div className="flex items-center gap-3 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-4xl">💰</span>
          <div className="flex-1">
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Salaries Dashboard</h1>
            <p className="text-slate-500 font-medium">Manage employee salaries, advances, and payout balances</p>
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
                  title: `Monthly Staff & Booker Salaries Sheet (${monthStr})`,
                  filename: `hr_salaries_${monthStr}.pdf`,
                  head: [["S.No", "Employee Name", "Designation", "Past Salary", "Inc/Dec", "Copy Salary", "Advance", "Balance Pay"]],
                  body: rows.map((r, idx) => [
                    String(idx + 1),
                    r.name,
                    r.designation,
                    r.pastVal.toLocaleString(),
                    `${r.copyVal - r.pastVal > 0 ? '+' : ''}${(r.copyVal - r.pastVal).toLocaleString()}`,
                    r.copyVal.toLocaleString(),
                    r.totalAdvances.toLocaleString(),
                    `${Math.max(0, r.balance).toLocaleString()} RS`
                  ]),
                  foot: [["TOTAL", "-", "-", totalPast.toLocaleString(), `${totalIncDec > 0 ? '+' : ''}${totalIncDec.toLocaleString()}`, totalCopy.toLocaleString(), "-", `${totalBalance.toLocaleString()} RS`]],
                  stats: [
                    { label: "Total Staff Count", value: `${rows.length}` },
                    { label: "Net Payout Balance", value: `${totalBalance.toLocaleString()} RS` }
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

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-10 text-center text-slate-500 font-bold">Loading salaries...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead>
                <tr>
                  <th colSpan={5} className="bg-white border-b-2 border-r border-slate-300"></th>
                  <th className="p-3 bg-yellow-200 text-yellow-950 border-r border-b-2 border-slate-300 text-center font-black text-xl" colSpan={1}>
                    {daysInMonth} Days
                  </th>
                  <th colSpan={4} className="bg-white border-b-2 border-slate-300"></th>
                </tr>
                <tr className="bg-slate-100 text-sm">
                  <th className="p-3 font-bold uppercase border-r border-b-2 border-slate-300 text-center w-12">S.No.</th>
                  <th className="p-3 font-bold uppercase border-r border-b-2 border-slate-300 bg-amber-50 text-amber-900 text-center w-32">Inc / Dec</th>
                  <th className="p-3 font-bold uppercase border-r border-b-2 border-slate-300 bg-blue-100 text-blue-900 text-center w-32">Past Value</th>
                  <th className="p-3 font-bold uppercase border-r border-b-2 border-slate-300 w-32">Designation</th>
                  <th className="p-3 font-bold uppercase border-r border-b-2 border-slate-300 w-48">Employee Name</th>
                  <th className="p-3 font-bold uppercase border-r border-b-2 border-slate-300 bg-yellow-300 text-yellow-950 text-center w-32">Copy</th>
                  <th className="p-3 font-bold uppercase border-r border-b-2 border-slate-300 text-center bg-cyan-100 text-cyan-900 w-24">Attend</th>
                  <th className="p-3 font-bold uppercase border-r border-b-2 border-slate-300 bg-slate-50 text-center w-28">Advance</th>
                  <th className="p-3 font-bold uppercase border-r border-b-2 border-slate-300 bg-purple-100 text-purple-900 text-center w-32">Balance</th>
                  <th className="p-3 font-bold uppercase border-b-2 border-slate-300 bg-emerald-100 text-emerald-900 text-center w-32">Round</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((row, index) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-bold text-slate-500 border-r border-slate-300 text-center">{index + 1}</td>
                    
                    <td className="p-0 border-r border-slate-300 bg-amber-50/50 relative group">
                      {editIncDecId === row.id ? (
                        <div className="flex h-full">
                          <input 
                            type="number" 
                            className="w-full p-3 font-bold font-mono text-right bg-white outline-none"
                            autoFocus
                            placeholder="Inc/Dec"
                            value={editIncDecValue}
                            onChange={e => setEditIncDecValue(e.target.value)}
                            onBlur={() => handleSaveIncDec(row.id, row.pastVal)}
                            onKeyDown={e => {
                              if (e.key === "Escape") {
                                e.preventDefault();
                                setEditIncDecId(null);
                                return;
                              }
                              if (e.key === "Enter" || e.key === "ArrowDown") {
                                e.preventDefault();
                                if (index + 1 < rows.length) {
                                  const nr = rows[index + 1];
                                  handleSaveIncDec(row.id, row.pastVal, { id: nr.id, val: (nr.copyVal - nr.pastVal).toString() });
                                } else {
                                  handleSaveIncDec(row.id, row.pastVal);
                                }
                              } else if (e.key === "ArrowUp") {
                                e.preventDefault();
                                if (index - 1 >= 0) {
                                  const pr = rows[index - 1];
                                  handleSaveIncDec(row.id, row.pastVal, { id: pr.id, val: (pr.copyVal - pr.pastVal).toString() });
                                } else {
                                  handleSaveIncDec(row.id, row.pastVal);
                                }
                              }
                            }}
                          />
                        </div>
                      ) : (
                        <div 
                          className={`w-full h-full p-3 font-bold font-mono text-right cursor-pointer hover:bg-amber-100 ${
                            row.copyVal - row.pastVal > 0 
                              ? "text-emerald-600" 
                              : row.copyVal - row.pastVal < 0 
                                ? "text-rose-600" 
                                : "text-slate-400"
                          }`}
                          onClick={() => { 
                            setEditIncDecId(row.id); 
                            setEditIncDecValue((row.copyVal - row.pastVal).toString()); 
                          }}
                        >
                          {row.copyVal - row.pastVal > 0 
                            ? `+${(row.copyVal - row.pastVal).toLocaleString()}` 
                            : row.copyVal - row.pastVal < 0 
                              ? (row.copyVal - row.pastVal).toLocaleString() 
                              : "-"}
                        </div>
                      )}
                    </td>

                    <td className="p-3 font-bold font-mono text-blue-900 bg-blue-50/50 border-r border-slate-300 text-right">{row.pastVal.toLocaleString()}</td>
                    
                    <td className="p-0 border-r border-slate-300 relative group">
                      {editEmpId === row.id ? (
                        <input 
                          type="text" 
                          className="w-full h-full p-3 font-bold text-slate-700 bg-white outline-none"
                          value={editEmpDesignation}
                          onChange={e => setEditEmpDesignation(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && handleSaveEmployee(row.id)}
                        />
                      ) : (
                        <div 
                          className="w-full h-full p-3 font-bold text-slate-700 cursor-pointer hover:bg-slate-100"
                          onClick={() => { setEditEmpId(row.id); setEditEmpName(row.name); setEditEmpDesignation(row.designation); }}
                        >
                          {row.designation}
                        </div>
                      )}
                    </td>

                    <td className="p-0 border-r border-slate-300 relative group">
                      {editEmpId === row.id ? (
                        <input 
                          type="text" 
                          className="w-full h-full p-3 font-semibold text-slate-900 bg-white outline-none"
                          autoFocus
                          value={editEmpName}
                          onChange={e => setEditEmpName(e.target.value)}
                          onBlur={() => handleSaveEmployee(row.id)}
                          onKeyDown={e => e.key === 'Enter' && handleSaveEmployee(row.id)}
                        />
                      ) : (
                        <div 
                          className="w-full h-full p-3 font-semibold text-slate-900 cursor-pointer hover:bg-slate-100"
                          onClick={() => { setEditEmpId(row.id); setEditEmpName(row.name); setEditEmpDesignation(row.designation); }}
                        >
                          {row.name}
                        </div>
                      )}
                    </td>
                    
                    <td className="p-0 border-r border-slate-300 bg-yellow-50 relative group">
                      {editSalaryId === row.id ? (
                        <div className="flex h-full">
                          <input 
                            type="number" 
                            className="w-full p-3 font-bold font-mono text-right bg-white ring-2 ring-indigo-500 outline-none"
                            autoFocus
                            value={editSalaryValue}
                            onChange={e => setEditSalaryValue(e.target.value)}
                            onBlur={() => handleSaveSalary(row.id)}
                            onKeyDown={e => {
                              if (e.key === "Escape") {
                                e.preventDefault();
                                setEditSalaryId(null);
                                return;
                              }
                              if (e.key === "Enter" || e.key === "ArrowDown") {
                                e.preventDefault();
                                if (index + 1 < rows.length) {
                                  const nr = rows[index + 1];
                                  handleSaveSalary(row.id, { id: nr.id, val: nr.copyVal.toString() });
                                } else {
                                  handleSaveSalary(row.id);
                                }
                              } else if (e.key === "ArrowUp") {
                                e.preventDefault();
                                if (index - 1 >= 0) {
                                  const pr = rows[index - 1];
                                  handleSaveSalary(row.id, { id: pr.id, val: pr.copyVal.toString() });
                                } else {
                                  handleSaveSalary(row.id);
                                }
                              }
                            }}
                          />
                        </div>
                      ) : (
                        <div 
                          className="w-full h-full p-3 font-bold font-mono text-yellow-900 text-right cursor-pointer hover:bg-yellow-200"
                          onClick={() => { setEditSalaryId(row.id); setEditSalaryValue(row.copyVal.toString()); }}
                        >
                          {row.copyVal.toLocaleString()}
                        </div>
                      )}
                    </td>

                    <td className="p-3 font-bold font-mono text-cyan-900 bg-cyan-50 border-r border-slate-300 text-center">
                      {row.totalShifts}
                    </td>

                    <td className="p-3 font-bold font-mono text-right border-r border-slate-300 bg-slate-50 text-slate-700">
                      {row.totalAdvances > 0 ? row.totalAdvances.toLocaleString() : "-"}
                    </td>

                    <td className="p-3 font-bold font-mono border-r border-slate-300 text-right bg-purple-50/50">
                      {row.balance.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </td>

                    <td className="p-3 font-black font-mono text-emerald-900 bg-emerald-50 text-right">
                      {row.roundVal.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-4 border-slate-800 bg-slate-50 text-lg">
                <tr>
                  <td className="p-4 border-r border-slate-300 bg-slate-50"></td>
                  <td className="p-4 font-black font-mono text-right border-r border-slate-300 bg-amber-100 text-amber-950">
                    {totalIncDec > 0 ? `+${totalIncDec.toLocaleString()}` : totalIncDec.toLocaleString()}
                  </td>
                  <td className="p-4 font-black font-mono text-right border-r border-slate-300 bg-blue-100 text-blue-950">{totalPast.toLocaleString()}</td>
                  <td className="p-4 font-black uppercase text-right border-r border-slate-300">Totals</td>
                  <td className="p-4 border-r border-slate-300 bg-slate-50"></td>
                  <td className="p-4 font-black font-mono text-right border-r border-slate-300 bg-yellow-200 text-yellow-950">{totalCopy.toLocaleString()}</td>
                  <td className="p-4 border-r border-slate-300 bg-cyan-100"></td>
                  <td className="p-4 border-r border-slate-300 bg-slate-100"></td>
                  <td className="p-4 font-black font-mono text-right border-r border-slate-300 bg-purple-200 text-purple-950">{totalBalance.toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                  <td className="p-4 font-black font-mono text-right bg-emerald-200 text-emerald-950">{totalRound.toLocaleString()}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
