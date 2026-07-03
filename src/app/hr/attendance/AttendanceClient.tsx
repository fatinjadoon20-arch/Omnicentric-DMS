"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { getAttendanceForDate, saveAttendance, createSalaryAdvance, getSalaryAdvancesForDate, deleteSalaryAdvance } from "./actions";
import { exportToPDF } from "@/lib/pdfExport";

type Employee = {
  id: string;
  name: string;
  designation: string;
};

type Advance = {
  id: string;
  bookerId: string;
  amount: number;
  reason: string | null;
  date: Date;
  orderBooker: {
    name: string;
  };
};

export default function AttendanceClient({ employees }: { employees: Employee[] }) {
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [shifts, setShifts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  // Advance States
  const [advances, setAdvances] = useState<Advance[]>([]);
  const [advLoading, setAdvLoading] = useState(false);
  const [advBookerId, setAdvBookerId] = useState("");
  const [advAmount, setAdvAmount] = useState("");
  const [advReason, setAdvReason] = useState("");
  const [advSaving, setAdvSaving] = useState(false);
  const [advSuccess, setAdvSuccess] = useState(false);

  async function loadData() {
    setLoading(true);
    setAdvLoading(true);
    try {
      const records = await getAttendanceForDate(date);
      const advRecords = await getSalaryAdvancesForDate(date);
      
      const newShifts: Record<string, number> = {};
      
      // Default to 1
      employees.forEach(emp => {
        newShifts[emp.id] = 1; 
      });

      // Override with saved if any
      records.forEach(rec => {
        newShifts[rec.bookerId] = rec.shifts;
      });

      setShifts(newShifts);
      setAdvances(advRecords as unknown as Advance[]);
      
      // Default to first employee in dropdown if not set
      if (employees.length > 0 && !advBookerId) {
        setAdvBookerId(employees[0].id);
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
    setAdvLoading(false);
  }

  useEffect(() => {
    loadData();
  }, [date, employees]);

  const handleSaveAttendance = async () => {
    setSaving(true);
    setSuccess(false);
    
    const records = Object.entries(shifts).map(([bookerId, s]) => ({ bookerId, shifts: s }));
    await saveAttendance(date, records);
    
    setSaving(false);
    setSuccess(true);
    setTimeout(() => setSuccess(false), 3000);
  };

  const handleAddAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!advBookerId || !advAmount || parseFloat(advAmount) <= 0) return;

    setAdvSaving(true);
    setAdvSuccess(false);
    try {
      await createSalaryAdvance(advBookerId, date, parseFloat(advAmount), advReason);
      setAdvAmount("");
      setAdvReason("");
      setAdvSuccess(true);
      // Reload advances
      const advRecords = await getSalaryAdvancesForDate(date);
      setAdvances(advRecords as unknown as Advance[]);
      setTimeout(() => setAdvSuccess(false), 3000);
    } catch (e) {
      console.error(e);
    }
    setAdvSaving(false);
  };

  const handleDeleteAdvance = async (id: string) => {
    if (!confirm("Are you sure you want to delete this advance?")) return;
    
    setAdvLoading(true);
    try {
      await deleteSalaryAdvance(id);
      // Reload advances
      const advRecords = await getSalaryAdvancesForDate(date);
      setAdvances(advRecords as unknown as Advance[]);
    } catch (e) {
      console.error(e);
    }
    setAdvLoading(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href="/" className="text-sm font-medium text-slate-500 hover:underline mb-2 inline-block">
          &larr; Back to Dashboard
        </Link>
        <div className="flex items-center gap-3 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-4xl">⏱️</span>
          <div className="flex-1">
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Daily Attendance & Advances</h1>
            <p className="text-slate-500 font-medium">Mark shifts and manage salary advances for each employee</p>
          </div>
          <div className="flex items-center gap-3">
            <input 
              type="date" 
              value={date} 
              onChange={e => setDate(e.target.value)}
              className="p-2 border border-slate-300 rounded font-bold shadow-sm"
            />
            <button
              onClick={() => {
                exportToPDF({
                  title: `Daily Attendance & Shift Report (${date})`,
                  filename: `hr_attendance_${date}.pdf`,
                  head: [["Employee Name", "Designation", "Shifts Recorded"]],
                  body: employees.map(emp => [
                    emp.name,
                    emp.designation,
                    `${shifts[emp.id] ?? 1} Shift(s)`
                  ]),
                  stats: [
                    { label: "Total Employees", value: `${employees.length}` },
                    { label: "Total Shifts Marked", value: `${Object.values(shifts).reduce((sum, s) => sum + (s ?? 1), 0)}` }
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Col: Attendance Marker */}
        <div className="lg:col-span-2 space-y-6">
          {success && (
            <div className="bg-green-50 text-green-700 p-4 rounded-lg font-bold shadow-sm border border-green-200">
              Attendance saved successfully!
            </div>
          )}

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-4 bg-slate-50 border-b border-slate-200">
              <h2 className="font-bold text-slate-800 text-lg">Mark Attendance</h2>
            </div>
            {loading ? (
              <div className="p-10 text-center text-slate-500 font-bold">Loading records...</div>
            ) : (
              <>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="p-4 font-bold tracking-wider uppercase text-sm border-b border-slate-300 text-slate-600 w-1/4">Designation</th>
                      <th className="p-4 font-bold tracking-wider uppercase text-sm border-b-2 border-slate-300 text-slate-600">Employee Name</th>
                      <th className="p-4 font-bold tracking-wider uppercase text-sm border-b-2 border-slate-300 text-slate-600 text-center w-48">Shifts / Present</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {employees.map(emp => (
                      <tr key={emp.id} className="hover:bg-slate-50">
                        <td className="p-4 font-bold text-slate-700">{emp.designation}</td>
                        <td className="p-4 font-semibold text-slate-900">{emp.name}</td>
                        <td className="p-4">
                          <div className="flex items-center justify-center gap-2">
                            <button 
                              onClick={() => setShifts(s => ({ ...s, [emp.id]: Math.max(0, (s[emp.id] || 0) - 0.5) }))}
                              className="w-8 h-8 flex items-center justify-center bg-slate-200 hover:bg-slate-300 rounded-full font-bold text-slate-700"
                            >-</button>
                            <input 
                              type="number"
                              step="0.5"
                              min="0"
                              value={shifts[emp.id] ?? 1}
                              onChange={e => setShifts(s => ({ ...s, [emp.id]: parseFloat(e.target.value) || 0 }))}
                              className="w-16 text-center p-1 border border-slate-300 rounded font-bold"
                            />
                            <button 
                              onClick={() => setShifts(s => ({ ...s, [emp.id]: (s[emp.id] || 0) + 0.5 }))}
                              className="w-8 h-8 flex items-center justify-center bg-slate-200 hover:bg-slate-300 rounded-full font-bold text-slate-700"
                            >+</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
                  <button 
                    onClick={handleSaveAttendance}
                    disabled={saving}
                    className="bg-slate-900 hover:bg-slate-800 text-white font-bold py-2 px-6 rounded shadow-sm disabled:opacity-50"
                  >
                    {saving ? "Saving..." : "Save Attendance"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right Col: Advances panel */}
        <div className="space-y-6">
          {/* Add Advance Form */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <h2 className="font-bold text-slate-800 text-lg">Record Salary Advance</h2>
            {advSuccess && (
              <div className="bg-green-50 text-green-700 p-3 rounded font-bold text-sm border border-green-200">
                Advance recorded successfully!
              </div>
            )}
            <form onSubmit={handleAddAdvance} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-600 mb-1">Employee</label>
                <select
                  value={advBookerId}
                  onChange={e => setAdvBookerId(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded font-semibold bg-slate-50"
                  required
                >
                  <option value="" disabled>Select Employee</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.designation})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-600 mb-1">Amount (Rs.)</label>
                <input
                  type="number"
                  placeholder="e.g. 5000"
                  value={advAmount}
                  onChange={e => setAdvAmount(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded font-semibold"
                  required
                  min="1"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-600 mb-1">Reason / Note</label>
                <input
                  type="text"
                  placeholder="e.g. Personal emergency"
                  value={advReason}
                  onChange={e => setAdvReason(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded font-medium"
                />
              </div>

              <button
                type="submit"
                disabled={advSaving || !advBookerId}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded shadow-sm disabled:opacity-50 transition-colors"
              >
                {advSaving ? "Recording..." : "Record Advance"}
              </button>
            </form>
          </div>

          {/* Advances for the day */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-4 bg-slate-50 border-b border-slate-200">
              <h2 className="font-bold text-slate-800 text-base">Advances for {new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</h2>
            </div>
            {advLoading ? (
              <div className="p-6 text-center text-slate-500 font-bold text-sm">Loading advances...</div>
            ) : advances.length === 0 ? (
              <div className="p-6 text-center text-slate-400 font-medium text-sm">No advances recorded for this date.</div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                {advances.map(adv => (
                  <div key={adv.id} className="p-4 hover:bg-slate-50 transition-colors flex justify-between items-center gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 text-sm truncate">{adv.orderBooker.name}</div>
                      {adv.reason && <div className="text-xs text-slate-500 font-medium truncate mt-0.5">{adv.reason}</div>}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-bold font-mono text-blue-600 text-sm">
                        {adv.amount.toLocaleString()}
                      </span>
                      <button
                        onClick={() => handleDeleteAdvance(adv.id)}
                        className="text-xs text-rose-500 hover:text-rose-700 hover:bg-rose-50 p-1.5 rounded transition-colors font-bold"
                        title="Delete this entry"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
