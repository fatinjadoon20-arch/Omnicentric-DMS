export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import CreditReportClient from "./CreditReportClient";

export default async function CreditReportPage({ params }: { params: Promise<{ companyId: string }> }) {
  const resolvedParams = await params;
  
  const company = await prisma.company.findUnique({
    where: { id: resolvedParams.companyId },
    include: {
      orderBookers: {
        orderBy: { name: 'asc' }
      }
    }
  });

  if (!company) {
    notFound();
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <CreditReportClient 
        companyId={company.id} 
        companyName={company.name} 
        orderBookers={company.orderBookers} 
      />
    </div>
  );
}
