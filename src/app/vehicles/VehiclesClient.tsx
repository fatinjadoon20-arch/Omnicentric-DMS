"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { getVehiclesData, saveVehicle, deleteVehicle, updateMonthlyExpense } from "./actions";

type Vehicle = {
  id: string;
  name: string;
  fixedExpense: number;
  yearlyToken: number;
  yearlyPasing: number;
  yearlyPermit: number;
  yearlySticker: number;
};

type MonthlyExpense = {
  vehicleId: string;
  petrolDiesel: number;
  gas: number;
  maintenance: number;
  parts: number;
  oil: number;
  challan: number;
  wash: number;
};

export default function VehiclesClient() {
  const [monthStr, setMonthStr] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}`;
  });

  const [activeTab, setActiveTab] = useState<"expenses" | "manage">("expenses");
  const [loading, setLoading] = useState(true);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [monthlyExpenses, setMonthlyExpenses] = useState<MonthlyExpense[]>([]);

  // Form states for adding/editing a vehicle
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [vehName, setVehName] = useState("");
  const [vehFixedExpense, setVehFixedExpense] = useState("");
  const [vehToken, setVehToken] = useState("");
  const [vehPasing, setVehPasing] = useState("");
  const [vehPermit, setVehPermit] = useState("");
  const [vehSticker, setVehSticker] = useState("");
  const [vehSaving, setVehSaving] = useState(false);

  // Editing monthly expense states
  const [editExpId, setEditExpId] = useState<string | null>(null); // vehicleId
  const [editField, setEditField] = useState<string | null>(null); // field name
  const [editValue, setEditValue] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await getVehiclesData(monthStr);
      setVehicles(data.vehicles);
      setMonthlyExpenses(data.monthlyExpenses);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [monthStr]);

  const handleSaveVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehName.trim()) return;

    setVehSaving(true);
    try {
      await saveVehicle({
        id: editingVehicleId || undefined,
        name: vehName.trim(),
        fixedExpense: parseFloat(vehFixedExpense) || 0,
        yearlyToken: parseFloat(vehToken) || 0,
        yearlyPasing: parseFloat(vehPasing) || 0,
        yearlyPermit: parseFloat(vehPermit) || 0,
        yearlySticker: parseFloat(vehSticker) || 0
      });
      // Reset form
      setEditingVehicleId(null);
      setVehName("");
      setVehFixedExpense("");
      setVehToken("");
      setVehPasing("");
      setVehPermit("");
      setVehSticker("");
      await loadData();
    } catch (err) {
      console.error(err);
    }
    setVehSaving(false);
  };

  const handleEditVehicleClick = (v: Vehicle) => {
    setEditingVehicleId(v.id);
    setVehName(v.name);
    setVehFixedExpense(v.fixedExpense.toString());
    setVehToken(v.yearlyToken.toString());
    setVehPasing(v.yearlyPasing.toString());
    setVehPermit(v.yearlyPermit.toString());
    setVehSticker(v.yearlySticker.toString());
    setActiveTab("manage");
  };

  const handleDeleteVehicleClick = async (id: string) => {
    if (!confirm("Are you sure you want to delete this vehicle? All monthly records for it will be lost.")) return;
    setLoading(true);
    await deleteVehicle(id);
    await loadData();
  };

  const handleSaveExpense = async (vehicleId: string, field: string) => {
    const val = parseFloat(editValue) || 0;
    setLoading(true);
    await updateMonthlyExpense({
      vehicleId,
      month: monthStr,
      [field]: val
    });
    setEditExpId(null);
    setEditField(null);
    await loadData();
  };

  // Compile calculations for each row
  const rows = useMemo(() => {
    return vehicles.map((v, index) => {
      const exp = monthlyExpenses.find(e => e.vehicleId === v.id) || {
        petrolDiesel: 0,
        gas: 0,
        maintenance: 0,
        parts: 0,
        oil: 0,
        challan: 0,
        wash: 0
      };

      const totalFuel = exp.petrolDiesel + exp.gas;

      // Yearly divided by 12
      const mSticker = Math.round(v.yearlySticker / 12);
      const mPasing = Math.round(v.yearlyPasing / 12);
      const mToken = Math.round(v.yearlyToken / 12);
      const mPermit = Math.round(v.yearlyPermit / 12);

      // Total Monthly Expense
      const total = totalFuel + exp.maintenance + exp.parts + exp.oil + exp.challan + exp.wash + mSticker + mPasing + mToken + mPermit + v.fixedExpense;
      
      // Per day (divided by 26)
      const perDay = Math.round(total / 26);

      return {
        ...v,
        sNo: index + 1,
        exp,
        totalFuel,
        mSticker,
        mPasing,
        mToken,
        mPermit,
        total,
        perDay
      };
    });
  }, [vehicles, monthlyExpenses]);

  // Grand Totals for Footer
  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc.totalFuel += r.totalFuel;
        acc.gas += r.exp.gas;
        acc.petrolDiesel += r.exp.petrolDiesel;
        acc.maintenance += r.exp.maintenance;
        acc.parts += r.exp.parts;
        acc.oil += r.exp.oil;
        acc.challan += r.exp.challan;
        acc.wash += r.exp.wash;
        acc.sticker += r.mSticker;
        acc.pasing += r.mPasing;
        acc.token += r.mToken;
        acc.permit += r.mPermit;
        acc.total += r.total;
        acc.perDay += r.perDay;
        return acc;
      },
      {
        totalFuel: 0,
        gas: 0,
        petrolDiesel: 0,
        maintenance: 0,
        parts: 0,
        oil: 0,
        challan: 0,
        wash: 0,
        sticker: 0,
        pasing: 0,
        token: 0,
        permit: 0,
        total: 0,
        perDay: 0
      }
    );
  }, [rows]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href="/" className="text-sm font-medium text-slate-500 hover:underline mb-2 inline-block">
          &larr; Back to Dashboard
        </Link>
        <div className="flex items-center gap-3 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-4xl">🚚</span>
          <div className="flex-1">
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Vehicle Expenses</h1>
            <p className="text-slate-500 font-medium">Track vehicle fuel, maintenance, washes, and divided yearly expenses</p>
          </div>
          <div className="flex items-center gap-4">
            <input 
              type="month" 
              value={monthStr} 
              onChange={e => setMonthStr(e.target.value)}
              className="p-2 border border-slate-300 rounded font-bold shadow-sm bg-slate-50"
            />
          </div>
        </div>
      </div>

      {/* Tabs bar */}
      <div className="flex gap-4 border-b border-slate-200">
        <button
          onClick={() => setActiveTab("expenses")}
          className={`pb-3 font-bold text-sm tracking-tight border-b-2 px-1 transition-all ${
            activeTab === "expenses" ? "border-slate-900 text-slate-900" : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          Expenses Sheet
        </button>
        <button
          onClick={() => setActiveTab("manage")}
          className={`pb-3 font-bold text-sm tracking-tight border-b-2 px-1 transition-all ${
            activeTab === "manage" ? "border-slate-900 text-slate-900" : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          Manage Vehicles & Yearly Costs
        </button>
      </div>

      {activeTab === "expenses" && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-10 text-center text-slate-500 font-bold">Loading sheet...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse whitespace-nowrap text-sm">
                <thead>
                  <tr className="bg-slate-100 text-xs font-black border-b border-slate-200 text-slate-500 text-center">
                    <th colSpan={2} className="border-r border-slate-200"></th>
                    <th colSpan={3} className="bg-orange-100/50 text-orange-950 p-2 border-r border-slate-200">Fuel Expenses</th>
                    <th colSpan={5} className="bg-blue-50 text-blue-950 p-2 border-r border-slate-200">Monthly Expenses</th>
                    <th colSpan={4} className="bg-purple-50 text-purple-950 p-2 border-r border-slate-200 font-bold">Yearly divided / 12</th>
                    <th colSpan={2} className="bg-emerald-50 text-emerald-950 p-2">Totals</th>
                  </tr>
                  <tr className="bg-slate-50 border-b-2 border-slate-300 text-slate-700">
                    <th className="p-3 font-bold border-r border-slate-200 text-center w-12">S.No</th>
                    <th className="p-3 font-bold border-r border-slate-200 w-48">Car Name</th>
                    
                    <th className="p-3 font-bold border-r border-slate-200 bg-orange-200/50 text-orange-900 text-right">PET.DISAL GASS</th>
                    <th className="p-3 font-bold border-r border-slate-200 bg-orange-100/20 text-orange-900 text-right w-28">GASS</th>
                    <th className="p-3 font-bold border-r border-slate-200 bg-orange-100/20 text-orange-900 text-right w-28">PET.DISEL</th>
                    
                    <th className="p-3 font-bold border-r border-slate-200 bg-blue-50/50 text-blue-900 text-right w-28">MENT</th>
                    <th className="p-3 font-bold border-r border-slate-200 bg-blue-50/50 text-blue-900 text-right w-28">PARTS</th>
                    <th className="p-3 font-bold border-r border-slate-200 bg-blue-50/50 text-blue-900 text-right w-28">OIL</th>
                    <th className="p-3 font-bold border-r border-slate-200 bg-blue-50/50 text-blue-900 text-right w-28">CHALAN</th>
                    <th className="p-3 font-bold border-r border-slate-200 bg-blue-50/50 text-blue-900 text-right w-28">WASH</th>
                    
                    <th className="p-3 font-semibold border-r border-slate-200 bg-purple-50 text-purple-900 text-right w-24">STICKER</th>
                    <th className="p-3 font-semibold border-r border-slate-200 bg-purple-50 text-purple-900 text-right w-24">PASING</th>
                    <th className="p-3 font-semibold border-r border-slate-200 bg-purple-50 text-purple-900 text-right w-24">TOKEN</th>
                    <th className="p-3 font-semibold border-r border-slate-200 bg-purple-50 text-purple-900 text-right w-24">PERMIT</th>
                    
                    <th className="p-3 font-black border-r border-slate-200 bg-emerald-100 text-emerald-950 text-right w-36 text-base">TOTAL</th>
                    <th className="p-3 font-black bg-emerald-200 text-emerald-950 text-right w-32 text-base">PER DAY</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {rows.map(row => {
                    const makeEditableField = (field: keyof MonthlyExpense, displayVal: number) => {
                      const isEditing = editExpId === row.id && editField === field;
                      return (
                        <td key={field} className="p-0 border-r border-slate-200 text-right relative group">
                          {isEditing ? (
                            <input 
                              type="number"
                              className="w-full p-3 font-bold font-mono text-right bg-white outline-none"
                              autoFocus
                              value={editValue}
                              onChange={e => setEditValue(e.target.value)}
                              onBlur={() => handleSaveExpense(row.id, field)}
                              onKeyDown={e => e.key === 'Enter' && handleSaveExpense(row.id, field)}
                            />
                          ) : (
                            <div 
                              className="w-full h-full p-3 font-bold font-mono cursor-pointer hover:bg-slate-100"
                              onClick={() => {
                                setEditExpId(row.id);
                                setEditField(field);
                                setEditValue(displayVal ? displayVal.toString() : "");
                              }}
                            >
                              {displayVal > 0 ? displayVal.toLocaleString() : "-"}
                            </div>
                          )}
                        </td>
                      );
                    };

                    return (
                      <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3 text-center border-r border-slate-200 font-semibold text-slate-500">{row.sNo}</td>
                        <td className="p-3 border-r border-slate-200 font-bold text-slate-900">{row.name}</td>
                        
                        <td className="p-3 border-r border-slate-200 text-right font-black font-mono bg-orange-50/50 text-orange-950">
                          {row.totalFuel > 0 ? row.totalFuel.toLocaleString() : "-"}
                        </td>
                        {makeEditableField("gas", row.exp.gas)}
                        {makeEditableField("petrolDiesel", row.exp.petrolDiesel)}
                        
                        {makeEditableField("maintenance", row.exp.maintenance)}
                        {makeEditableField("parts", row.exp.parts)}
                        {makeEditableField("oil", row.exp.oil)}
                        {makeEditableField("challan", row.exp.challan)}
                        {makeEditableField("wash", row.exp.wash)}
                        
                        <td className="p-3 border-r border-slate-200 text-right font-semibold font-mono bg-purple-50/50 text-purple-900">
                          {row.mSticker > 0 ? row.mSticker.toLocaleString() : "-"}
                        </td>
                        <td className="p-3 border-r border-slate-200 text-right font-semibold font-mono bg-purple-50/50 text-purple-900">
                          {row.mPasing > 0 ? row.mPasing.toLocaleString() : "-"}
                        </td>
                        <td className="p-3 border-r border-slate-200 text-right font-semibold font-mono bg-purple-50/50 text-purple-900">
                          {row.mToken > 0 ? row.mToken.toLocaleString() : "-"}
                        </td>
                        <td className="p-3 border-r border-slate-200 text-right font-semibold font-mono bg-purple-50/50 text-purple-900">
                          {row.mPermit > 0 ? row.mPermit.toLocaleString() : "-"}
                        </td>
                        
                        <td className="p-3 border-r border-slate-200 text-right font-black font-mono bg-emerald-50 text-emerald-900 text-base">
                          {row.total.toLocaleString()}
                        </td>
                        <td className="p-3 text-right font-black font-mono bg-emerald-100 text-emerald-950 text-base">
                          {row.perDay.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t-4 border-slate-800 bg-slate-50 text-sm font-black text-right">
                  <tr>
                    <td colSpan={2} className="p-4 border-r border-slate-200 uppercase text-center text-slate-800">Totals</td>
                    <td className="p-4 border-r border-slate-200 bg-orange-100/50 text-orange-950 font-black font-mono">{totals.totalFuel.toLocaleString()}</td>
                    <td className="p-4 border-r border-slate-200 text-orange-900 font-bold font-mono">{totals.gas.toLocaleString()}</td>
                    <td className="p-4 border-r border-slate-200 text-orange-900 font-bold font-mono">{totals.petrolDiesel.toLocaleString()}</td>
                    <td className="p-4 border-r border-slate-200 text-blue-900 font-bold font-mono">{totals.maintenance.toLocaleString()}</td>
                    <td className="p-4 border-r border-slate-200 text-blue-900 font-bold font-mono">{totals.parts.toLocaleString()}</td>
                    <td className="p-4 border-r border-slate-200 text-blue-900 font-bold font-mono">{totals.oil.toLocaleString()}</td>
                    <td className="p-4 border-r border-slate-200 text-blue-900 font-bold font-mono">{totals.challan.toLocaleString()}</td>
                    <td className="p-4 border-r border-slate-200 text-blue-900 font-bold font-mono">{totals.wash.toLocaleString()}</td>
                    <td className="p-4 border-r border-slate-200 text-purple-900 font-semibold font-mono">{totals.sticker.toLocaleString()}</td>
                    <td className="p-4 border-r border-slate-200 text-purple-900 font-semibold font-mono">{totals.pasing.toLocaleString()}</td>
                    <td className="p-4 border-r border-slate-200 text-purple-900 font-semibold font-mono">{totals.token.toLocaleString()}</td>
                    <td className="p-4 border-r border-slate-200 text-purple-900 font-semibold font-mono">{totals.permit.toLocaleString()}</td>
                    <td className="p-4 border-r border-slate-200 bg-emerald-100 text-emerald-950 font-black font-mono text-base">{totals.total.toLocaleString()}</td>
                    <td className="p-4 bg-emerald-200 text-emerald-950 font-black font-mono text-base">{totals.perDay.toLocaleString()}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "manage" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Add / Edit Form */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4 h-fit">
            <h2 className="font-bold text-slate-800 text-lg">
              {editingVehicleId ? "Edit Vehicle Info" : "Register New Vehicle"}
            </h2>
            <form onSubmit={handleSaveVehicle} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-600 mb-1">Vehicle/Car Name</label>
                <input
                  type="text"
                  placeholder="e.g. SUZUKI ATD 6193"
                  value={vehName}
                  onChange={e => setVehName(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded font-semibold"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-600 mb-1">Fixed Monthly Expense (Rs.)</label>
                <input
                  type="number"
                  placeholder="driver salary, lease cost, helper salary etc."
                  value={vehFixedExpense}
                  onChange={e => setVehFixedExpense(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded font-medium"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-600 mb-1">Yearly Token Cost (Rs.)</label>
                <input
                  type="number"
                  placeholder="yearly tax/token"
                  value={vehToken}
                  onChange={e => setVehToken(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded font-medium"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-600 mb-1">Yearly Passing Cost (Rs.)</label>
                <input
                  type="number"
                  placeholder="yearly passing chalan"
                  value={vehPasing}
                  onChange={e => setVehPasing(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded font-medium"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-600 mb-1">Yearly Permit Cost (Rs.)</label>
                <input
                  type="number"
                  placeholder="yearly route permit"
                  value={vehPermit}
                  onChange={e => setVehPermit(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded font-medium"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-600 mb-1">Yearly Sticker Cost (Rs.)</label>
                <input
                  type="number"
                  placeholder="yearly sticker/branding permit"
                  value={vehSticker}
                  onChange={e => setVehSticker(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded font-medium"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={vehSaving}
                  className="flex-1 bg-slate-900 hover:bg-slate-800 text-white font-bold py-2 px-4 rounded shadow-sm disabled:opacity-50 transition-colors"
                >
                  {vehSaving ? "Saving..." : editingVehicleId ? "Update Vehicle" : "Add Vehicle"}
                </button>
                {editingVehicleId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingVehicleId(null);
                      setVehName("");
                      setVehFixedExpense("");
                      setVehToken("");
                      setVehPasing("");
                      setVehPermit("");
                      setVehSticker("");
                    }}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-2 px-4 rounded transition-colors"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Vehicles List */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm h-fit">
            <div className="p-4 bg-slate-50 border-b border-slate-200">
              <h2 className="font-bold text-slate-800 text-base">Registered Vehicles</h2>
            </div>
            {loading ? (
              <div className="p-6 text-center text-slate-500 font-bold text-sm">Loading vehicles list...</div>
            ) : vehicles.length === 0 ? (
              <div className="p-6 text-center text-slate-400 font-medium text-sm">No vehicles registered yet. Register one on the left.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="p-3 font-bold">Vehicle Name</th>
                      <th className="p-3 font-bold text-right">Fixed Monthly</th>
                      <th className="p-3 font-bold text-right">Yearly Token</th>
                      <th className="p-3 font-bold text-right">Yearly Passing</th>
                      <th className="p-3 font-bold text-right">Yearly Permit</th>
                      <th className="p-3 font-bold text-right">Yearly Sticker</th>
                      <th className="p-3 font-bold text-center w-28">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {vehicles.map(v => (
                      <tr key={v.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3 font-bold text-slate-900">{v.name}</td>
                        <td className="p-3 text-right font-mono text-slate-700">{v.fixedExpense.toLocaleString()}</td>
                        <td className="p-3 text-right font-mono text-slate-700">{v.yearlyToken.toLocaleString()}</td>
                        <td className="p-3 text-right font-mono text-slate-700">{v.yearlyPasing.toLocaleString()}</td>
                        <td className="p-3 text-right font-mono text-slate-700">{v.yearlyPermit.toLocaleString()}</td>
                        <td className="p-3 text-right font-mono text-slate-700">{v.yearlySticker.toLocaleString()}</td>
                        <td className="p-3 text-center">
                          <div className="flex justify-center gap-2">
                            <button
                              onClick={() => handleEditVehicleClick(v)}
                              className="text-xs text-blue-600 hover:text-blue-800 font-bold"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteVehicleClick(v.id)}
                              className="text-xs text-rose-600 hover:text-rose-800 font-bold"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
