export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import BankLedgerClient from "./BankLedgerClient";

export default async function BankLedgerPage({ params }: { params: Promise<{ companyId: string }> }) {
  const resolvedParams = await params;
  const company = await prisma.company.findUnique({
    where: { id: resolvedParams.companyId },
    include: {
      bankAccounts: { orderBy: { name: 'asc' } }
    }
  });

  if (!company) return redirect("/companies");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-slate-800 tracking-tight">Bank Ledger</h1>
        <Link
          href={`/companies/${company.id}/bank-ledger/verification`}
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4 py-2 rounded-xl shadow transition-colors flex items-center gap-2 text-sm"
        >
          <span>🔐</span> Verification Center &rarr;
        </Link>
      </div>

      <BankLedgerClient 
        companyId={company.id} 
        bankAccounts={company.bankAccounts.map(b => ({ id: b.id, name: b.name, balance: b.balance }))} 
      />
    </div>
  );
}
