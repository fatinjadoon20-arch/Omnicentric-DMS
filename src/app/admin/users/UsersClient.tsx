"use client";

import { useState } from "react";
import { createUserAction, toggleUserStatus, deleteUserAction, changeUserPasswordAction } from "./actions";

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  createdAt: string;
}

export default function UsersClient({ initialUsers }: { initialUsers: User[] }) {
  const [users, setUsers] = useState<User[]>(initialUsers);
  const [showModal, setShowModal] = useState(false);
  const [passwordModalUser, setPasswordModalUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState("");
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const formData = new FormData(e.currentTarget);

    const res = await createUserAction(formData);
    if (res && res.error) {
      setError(res.error);
    } else {
      setShowModal(false);
      window.location.reload();
    }
    setLoading(false);
  };

  const handleToggle = async (id: string, current: boolean) => {
    await toggleUserStatus(id, current);
    setUsers(users.map(u => u.id === id ? { ...u, active: !current } : u));
  };

  const handleDelete = async (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete user "${name}"?`)) {
      await deleteUserAction(id);
      setUsers(users.filter(u => u.id !== id));
    }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!passwordModalUser) return;
    setLoading(true);
    setError("");
    setSuccessMsg("");

    const res = await changeUserPasswordAction(passwordModalUser.id, newPassword);
    if (res && res.error) {
      setError(res.error);
    } else {
      setSuccessMsg("Password successfully updated!");
      setTimeout(() => {
        setPasswordModalUser(null);
        setNewPassword("");
        setSuccessMsg("");
      }, 1500);
    }
    setLoading(false);
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "SUPER_ADMIN":
        return <span className="px-3 py-1 bg-amber-500/10 text-amber-800 border border-amber-500/30 rounded-full text-[11px] font-black uppercase tracking-wider">👑 Super Admin</span>;
      case "OPERATIONS_MANAGER":
        return <span className="px-3 py-1 bg-blue-500/10 text-blue-800 border border-blue-500/30 rounded-full text-[11px] font-black uppercase tracking-wider">💼 Operations Manager</span>;
      case "HR_MANAGER":
        return <span className="px-3 py-1 bg-emerald-500/10 text-emerald-800 border border-emerald-500/30 rounded-full text-[11px] font-black uppercase tracking-wider">🧑‍💼 HR Manager</span>;
      default:
        return <span className="px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-bold">{role}</span>;
    }
  };

  return (
    <div className="space-y-8 font-sans">
      
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white border border-slate-200/80 p-8 rounded-3xl shadow-sm">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <span>👥 Access &amp; Role Management</span>
          </h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Manage staff credentials, change passwords, assign RBAC roles, and control active login privileges.
          </p>
        </div>
        <button
          onClick={() => { setError(""); setShowModal(true); }}
          className="bg-slate-900 hover:bg-slate-800 text-white font-black px-6 py-3.5 rounded-2xl text-xs flex items-center gap-2 shadow-md transition-all cursor-pointer"
        >
          <span>+ Create New Account</span>
        </button>
      </div>

      {/* Staff Table */}
      <div className="bg-white border border-slate-200/80 rounded-3xl overflow-hidden shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-black text-slate-500 uppercase tracking-widest">
              <th className="p-4 pl-6">Staff Member</th>
              <th className="p-4">Email Address</th>
              <th className="p-4">Assigned Role</th>
              <th className="p-4 text-center">Login Status</th>
              <th className="p-4 pr-6 text-right">Security &amp; Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="p-4 pl-6 font-bold text-slate-900 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center font-black text-xs text-slate-700">
                    {u.name.charAt(0).toUpperCase()}
                  </div>
                  <span>{u.name}</span>
                </td>
                <td className="p-4 text-slate-600 font-mono text-xs font-semibold">{u.email}</td>
                <td className="p-4">{getRoleBadge(u.role)}</td>
                <td className="p-4 text-center">
                  <button
                    onClick={() => handleToggle(u.id, u.active)}
                    className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer shadow-2xs ${
                      u.active 
                        ? "bg-emerald-500/10 text-emerald-700 border border-emerald-500/30 hover:bg-rose-500/10 hover:text-rose-700" 
                        : "bg-rose-500/10 text-rose-700 border border-rose-500/30 hover:bg-emerald-500/10 hover:text-emerald-700"
                    }`}
                  >
                    {u.active ? "● Active" : "○ Disabled"}
                  </button>
                </td>
                <td className="p-4 pr-6 text-right space-x-2">
                  <button
                    onClick={() => { setError(""); setSuccessMsg(""); setNewPassword(""); setPasswordModalUser(u); }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer border border-slate-200"
                    title="Change Password"
                  >
                    <span>🔑 Change Password</span>
                  </button>

                  <button
                    onClick={() => handleDelete(u.id, u.name)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 bg-slate-100 hover:bg-rose-50 rounded-xl transition-all cursor-pointer"
                    title="Delete Account"
                  >
                    🗑️
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create User Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-8 w-full max-w-md shadow-2xl relative animate-fade-in">
            <button
              onClick={() => setShowModal(false)}
              className="absolute top-6 right-6 text-slate-400 hover:text-slate-700 font-bold text-lg"
            >
              ✕
            </button>
            <h2 className="text-xl font-black text-slate-900 mb-1">Create Staff User</h2>
            <p className="text-xs text-slate-500 mb-6">Assign operational roles and system access privileges.</p>

            {error && <div className="mb-4 text-xs font-bold text-rose-600 bg-rose-50 p-3 rounded-xl border border-rose-200">{error}</div>}

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5 uppercase tracking-wider">Full Name</label>
                <input type="text" name="name" required placeholder="e.g. Fatin / Ali" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-semibold text-slate-900 outline-none focus:border-slate-900 focus:bg-white" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1.5 uppercase tracking-wider">Email Address</label>
                <input type="email" name="email" required placeholder="manager@omnicentric.com" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-semibold text-slate-900 outline-none focus:border-slate-900 focus:bg-white" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1.5 uppercase tracking-wider">Password</label>
                <input type="password" name="password" required placeholder="••••••••" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-semibold text-slate-900 outline-none focus:border-slate-900 focus:bg-white" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1.5 uppercase tracking-wider">System Role</label>
                <select name="role" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-900 outline-none focus:border-slate-900 focus:bg-white">
                  <option value="OPERATIONS_MANAGER">Operations Manager (Daily Operations &amp; Ledgers)</option>
                  <option value="HR_MANAGER">HR Manager (Salaries &amp; Staff Attendance Only)</option>
                  <option value="SUPER_ADMIN">Super Admin (Full Unrestricted Access)</option>
                </select>
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2.5 rounded-xl font-bold text-slate-500 hover:bg-slate-100 cursor-pointer">Cancel</button>
                <button type="submit" disabled={loading} className="bg-slate-900 hover:bg-slate-800 text-white font-black px-5 py-2.5 rounded-xl shadow-md cursor-pointer">
                  {loading ? "Creating..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {passwordModalUser && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-8 w-full max-w-md shadow-2xl relative animate-fade-in">
            <button
              onClick={() => setPasswordModalUser(null)}
              className="absolute top-6 right-6 text-slate-400 hover:text-slate-700 font-bold text-lg"
            >
              ✕
            </button>
            <div className="flex items-center gap-3 mb-2">
              <span className="text-2xl">🔑</span>
              <div>
                <h2 className="text-xl font-black text-slate-900">Change Password</h2>
                <p className="text-xs font-semibold text-slate-500">Updating credentials for <strong className="text-slate-900">{passwordModalUser.name}</strong></p>
              </div>
            </div>

            {error && <div className="mt-4 text-xs font-bold text-rose-600 bg-rose-50 p-3 rounded-xl border border-rose-200">{error}</div>}
            {successMsg && <div className="mt-4 text-xs font-bold text-emerald-700 bg-emerald-50 p-3 rounded-xl border border-emerald-200">{successMsg}</div>}

            <form onSubmit={handleChangePasswordSubmit} className="space-y-4 text-xs mt-6">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5 uppercase tracking-wider">New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  placeholder="Enter new password (min 4 chars)"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-semibold text-slate-900 outline-none focus:border-slate-900 focus:bg-white"
                />
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setPasswordModalUser(null)} className="px-4 py-2.5 rounded-xl font-bold text-slate-500 hover:bg-slate-100 cursor-pointer">Cancel</button>
                <button type="submit" disabled={loading} className="bg-slate-900 hover:bg-slate-800 text-white font-black px-5 py-2.5 rounded-xl shadow-md cursor-pointer">
                  {loading ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
