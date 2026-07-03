export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import BudgetCashClient from "./BudgetCashClient";

export async function generateMetadata({ params }: { params: Promise<{ companyId: string }> }) {
  const resolvedParams = await params;
  const company = await prisma.company.findUnique({
    where: { id: resolvedParams.companyId }
  });
  return {
    title: company ? `${company.name} Budget Cash Ledger | Omnicentric DMS` : "Budget Cash Ledger",
  };
}

export default async function BudgetCashPage({ params }: { params: Promise<{ companyId: string }> }) {
  const resolvedParams = await params;
  const company = await prisma.company.findUnique({
    where: { id: resolvedParams.companyId },
    include: {
      orderBookers: { orderBy: { name: 'asc' } }
    }
  });

  if (!company) return redirect("/companies");

  return (
    <div className="space-y-6">
      <BudgetCashClient 
        companyId={company.id} 
        companyName={company.name}
        companyBudget={company.budget}
        initialBookers={company.orderBookers.map(b => ({ id: b.id, name: b.name }))}
      />
    </div>
  );
}
