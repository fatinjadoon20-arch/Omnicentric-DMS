export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import BulkSettlementClient from "./BulkSettlementClient";
import Link from "next/link";
import { notFound } from "next/navigation";

export default async function BulkSettlementPage({ params }: { params: Promise<{ companyId: string }> }) {
  const resolvedParams = await params;
  const companyId = resolvedParams.companyId;

  const company = await prisma.company.findUnique({
    where: { id: companyId },
    include: {
      orderBookers: {
        orderBy: { name: "asc" }
      },
      bankAccounts: {
        where: { isAssetFinancing: false },
        orderBy: { name: "asc" }
      }
    }
  });

  if (!company) {
    notFound();
  }

  // Need to make sure data is a plain object for client component
  const plainCompany = JSON.parse(JSON.stringify(company));

  const previousSheets = await prisma.dailySheet.findMany({
    where: {
      OR: [
        { orderBooker: { companyId: companyId } },
        { companyId: companyId }
      ]
    },
    orderBy: { date: "desc" },
    include: {
      orderBooker: true,
      transactions: {
        include: { bankAccount: true }
      },
      cashBreakdown: true
    }
  });

  const plainPreviousSheets = JSON.parse(JSON.stringify(previousSheets));

  const previousSettlementRecords = await prisma.bulkSettlementRecord.findMany({
    where: { companyId },
    orderBy: { date: "desc" }
  });
  const plainPreviousSettlementRecords = JSON.parse(JSON.stringify(previousSettlementRecords));

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end mb-4">
        <div>
          <Link href={`/companies/${companyId}`} className="text-gray-500 hover:text-black mb-2 inline-block">&larr; Back to {company.name}</Link>
          <h1 className="text-3xl font-bold">Bulk Daily Settlement (Excel View)</h1>
          <p className="text-gray-600">Enter cash and deposits for all bookers at once.</p>
        </div>
      </div>
      
      <BulkSettlementClient 
        companyId={company.id} 
        companyName={company.name}
        bookers={plainCompany.orderBookers} 
        bankAccounts={plainCompany.bankAccounts} 
        previousSheets={plainPreviousSheets}
        previousSettlementRecords={plainPreviousSettlementRecords}
      />
    </div>
  );
}
