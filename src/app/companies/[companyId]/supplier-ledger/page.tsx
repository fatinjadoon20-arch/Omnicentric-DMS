export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import SupplierLedgerClient from "./SupplierLedgerClient";

export default async function SupplierLedgerPage({ params }: { params: Promise<{ companyId: string }> }) {
  const { companyId } = await params;
  
  const company = await prisma.company.findUnique({
    where: { id: companyId },
  });

  if (!company) {
    notFound();
  }

  const ledger = await prisma.supplierLedger.findMany({
    where: { companyId },
    orderBy: { createdAt: "desc" }
  });

  return (
    <div className="max-w-[1400px] mx-auto space-y-6">
      <SupplierLedgerClient company={company} ledger={ledger} />
    </div>
  );
}
