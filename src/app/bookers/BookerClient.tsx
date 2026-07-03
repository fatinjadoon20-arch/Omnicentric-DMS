"use client";

import { useState } from "react";
import Link from "next/link";
import { createBooker, deleteBooker } from "./actions";
import type { Company, OrderBooker } from "@prisma/client";

type BookerWithCompany = OrderBooker & { company: Company };

export default function BookerClient({ 
  bookers, 
  companies 
}: { 
  bookers: BookerWithCompany[], 
  companies: Company[] 
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const formData = new FormData(e.currentTarget);
    const result = await createBooker(formData);
    
    if (result?.error) {
      setError(result.error);
    } else {
      (e.target as HTMLFormElement).reset();
    }
    setLoading(false);
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Are you sure you want to remove ${name} from the fleet?`)) {
      return;
    }
    setLoading(true);
    setError("");
    const result = await deleteBooker(id);
    if (result?.error) {
      setError(result.error);
    }
    setLoading(false);
  }

  return (
    <div className="space-y-8">
      <div className="card max-w-xl">
        <h2 className="text-xl font-bold mb-4">Assign New Order Booker</h2>
        {error && <div className="bg-red-50 text-red-600 p-3 rounded mb-4 text-sm font-medium">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Booker Name</label>
            <input type="text" name="name" required className="input-field" placeholder="e.g. John Doe" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Parent Company</label>
            <select name="companyId" required className="input-field bg-white">
              <option value="">Select a Company...</option>
              {companies.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <button type="submit" disabled={loading || companies.length === 0} className="btn-primary w-full">
            {loading ? "Assigning..." : "Assign Booker"}
          </button>
          {companies.length === 0 && (
            <p className="text-sm text-red-500 mt-2">You must create a Company first.</p>
          )}
        </form>
      </div>

      <div className="card">
        <h2 className="text-xl font-bold mb-4">Field Operators</h2>
        <div className="overflow-x-auto">
          <table className="table-container">
            <thead>
              <tr>
                <th>ID</th>
                <th>Booker Name</th>
                <th>Company Affiliation</th>
                <th>Joined</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {bookers.map((booker) => (
                <tr key={booker.id}>
                  <td className="text-sm text-gray-500 font-mono">{booker.id.slice(0, 8)}</td>
                  <td className="font-medium">
                    <Link href={`/bookers/${booker.id}`} className="text-blue-600 hover:underline font-semibold">
                      {booker.name}
                    </Link>
                  </td>
                  <td>{booker.company.name}</td>
                  <td>{new Date(booker.createdAt).toISOString().split('T')[0]}</td>
                  <td className="text-right">
                    <button
                      onClick={() => handleDelete(booker.id, booker.name)}
                      disabled={loading}
                      className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-700 font-bold rounded text-xs transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      title={`Delete ${booker.name}`}
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {bookers.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-gray-500 py-4">No order bookers assigned.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
