export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";
import BankTransactionsClient from "./BankTransactionsClient";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const bank = await prisma.bankAccount.findUnique({
    where: { id: resolvedParams.id }
  });
  return {
    title: bank ? `Bank Ledger: ${bank.name} | Omnicentric DMS` : "Bank Ledger | Omnicentric DMS",
    description: bank ? `Transaction history and ledger details for ${bank.name}.` : "Bank ledger details",
  };
}

export default async function BankDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const { id } = resolvedParams;

  const bankAccount = await prisma.bankAccount.findUnique({
    where: { id },
    include: {
      company: true,
    },
  });

  if (!bankAccount) {
    notFound();
  }

  // Fetch all transactions for this bank account
  const transactions = await prisma.bankTransaction.findMany({
    where: { bankAccountId: id },
    include: {
      orderBooker: true,
    },
    orderBy: [
      { date: "asc" },
      { createdAt: "asc" }
    ]
  });

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header and Breadcrumb */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          {bankAccount.company ? (
            <Link 
              href={`/companies/${bankAccount.company.id}`} 
              className="text-sm font-medium text-gray-500 hover:text-green-600 transition-colors"
              id="back-to-division-link"
            >
              &larr; Back to {bankAccount.company.name}
            </Link>
          ) : (
            <Link 
              href="/" 
              className="text-sm font-medium text-gray-500 hover:text-green-600 transition-colors"
              id="back-to-dashboard-link"
            >
              &larr; Back to Dashboard
            </Link>
          )}
        </div>
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <span className="text-3xl">🏦</span>
              <h1 className="text-3xl font-black text-gray-900 tracking-tight" id="bank-ledger-heading">
                {bankAccount.name}
              </h1>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Division:</span>
              {bankAccount.company ? (
                <Link 
                  href={`/companies/${bankAccount.company.id}`}
                  className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-50 text-green-800 border border-green-200 hover:bg-green-100 transition-colors"
                  id={`company-badge-${bankAccount.company.id}`}
                >
                  🏢 {bankAccount.company.name}
                </Link>
              ) : (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-800 border border-gray-200">
                  Global / Unassigned
                </span>
              )}
            </div>
          </div>
          
          <div className="bg-green-50 border border-green-100 rounded-xl p-4 flex flex-col items-end min-w-[200px]">
            <span className="text-xs font-bold text-green-800 uppercase tracking-wider mb-1">Total Current Balance</span>
            <span className="text-2xl font-black text-green-700 font-mono">
              {bankAccount.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })} RS
            </span>
          </div>
        </div>
      </div>

      {/* Transactions Table Card */}
      <BankTransactionsClient 
        bankAccount={{ id: bankAccount.id, name: bankAccount.name, balance: bankAccount.balance }}
        initialTransactions={JSON.parse(JSON.stringify(transactions))}
      />
    </div>
  );
}
