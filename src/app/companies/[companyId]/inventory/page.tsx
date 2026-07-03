export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import InventoryClient from "./InventoryClient";

export default async function InventoryPage({ params }: { params: Promise<{ companyId: string }> }) {
  const { companyId } = await params;
  
  const company = await prisma.company.findUnique({
    where: { id: companyId },
    include: {
      products: { orderBy: { name: "asc" } }
    }
  });

  if (!company) {
    notFound();
  }

  const transactions = await prisma.stockTransaction.findMany({
    where: { product: { companyId } },
    include: { product: true },
    orderBy: { createdAt: "desc" }
  });

  return (
    <div className="max-w-[1400px] mx-auto">
      <InventoryClient 
        companyId={company.id}
        companyName={company.name}
        products={company.products}
        transactions={transactions}
      />
    </div>
  );
}
