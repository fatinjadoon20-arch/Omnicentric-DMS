"use client";

import { useState } from "react";
import { createCompany, toggleCompanyStatus } from "./actions";
import type { Company } from "@prisma/client";
import Link from "next/link";

export default function CompanyClient({ companies }: { companies: Company[] }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const formData = new FormData(e.currentTarget);
    const result = await createCompany(formData);
    
    if (result?.error) {
      setError(result.error);
    } else {
      (e.target as HTMLFormElement).reset();
      setShowModal(false);
    }
    setLoading(false);
  }

  return (
    <div className="space-y-6">
      {/* Header with Title and Add Button */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Company Directory</h1>
          <p className="text-gray-600">Manage upstream suppliers and manufacturing entities.</p>
        </div>
        <button 
          onClick={() => setShowModal(true)}
          className="bg-black text-white hover:bg-gray-800 transition-colors rounded-full w-12 h-12 flex items-center justify-center text-2xl shadow-lg"
          title="Add New Company"
        >
          +
        </button>
      </div>

      {/* Grid of Companies */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {companies.map((company) => (
          <div key={company.id} className={`card flex flex-col items-center text-center hover:border-black transition-colors ${!company.active ? "opacity-50" : ""}`}>
            <Link href={`/companies/${company.id}`} className="flex flex-col items-center w-full group">
              <div className="w-20 h-20 rounded-2xl bg-gray-100 flex items-center justify-center text-3xl font-black text-gray-800 mb-4 group-hover:bg-gray-200 transition-colors">
                {company.name.charAt(0).toUpperCase()}
              </div>
              <h3 className="font-bold text-lg text-gray-900 group-hover:text-black">{company.name}</h3>
              <p className="text-xs text-gray-500 font-mono mt-1">{company.code}</p>
              <p className="text-xs text-gray-400 mt-1">{company.contact}</p>
            </Link>
            
            <div className="mt-4 pt-4 border-t w-full flex justify-between items-center">
              <span className={`px-2 py-1 rounded text-xs font-bold ${company.active ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                {company.active ? "ACTIVE" : "INACTIVE"}
              </span>
              <button 
                onClick={() => toggleCompanyStatus(company.id, company.active)}
                className="text-xs text-gray-500 hover:text-black underline"
              >
                Toggle
              </button>
            </div>
          </div>
        ))}
        {companies.length === 0 && (
          <div className="col-span-full text-center py-12 text-gray-500 italic bg-gray-50 rounded-lg border border-dashed border-gray-300">
            No companies registered in the directory.
          </div>
        )}
      </div>

      {/* Add Company Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md relative">
            <button 
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-black font-bold text-xl"
            >
              &times;
            </button>
            <h2 className="text-2xl font-bold mb-4">Register New Company</h2>
            {error && <div className="bg-red-50 text-red-600 p-3 rounded mb-4 text-sm">{error}</div>}
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-bold mb-1 text-gray-700">Company Name</label>
                <input type="text" name="name" required className="input-field bg-gray-50" placeholder="e.g. Acme Corp" />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1 text-gray-700">Registration Code</label>
                <input type="text" name="code" required className="input-field bg-gray-50" placeholder="e.g. ACME-001" />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1 text-gray-700">Primary Contact</label>
                <input type="text" name="contact" required className="input-field bg-gray-50" placeholder="Phone or Email" />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-3 mt-2">
                {loading ? "Registering..." : "Register Company"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
