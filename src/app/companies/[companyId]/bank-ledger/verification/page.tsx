export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import VerificationClient from "./VerificationClient";

export default async function BankVerificationPage({ params }: { params: Promise<{ companyId: string }> }) {
  const resolvedParams = await params;
  const company = await prisma.company.findUnique({
    where: { id: resolvedParams.companyId }
  });

  if (!company) return redirect("/companies");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link 
            href={`/companies/${company.id}/bank-ledger`}
            className="text-indigo-600 hover:text-indigo-800 font-bold text-sm mb-1 inline-flex items-center gap-1"
          >
            &larr; Back to Bank Ledger
          </Link>
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2 mt-1">
            <span>🛡️</span> Executive Verification Center
          </h1>
          <p className="text-sm font-medium text-slate-500 mt-0.5">
            Audit, verify, and lock pending bank deposits and withdrawals across all accounts.
          </p>
        </div>
      </div>

      <VerificationClient companyId={company.id} />
    </div>
  );
}
