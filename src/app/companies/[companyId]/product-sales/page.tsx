export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import ProductSalesClient from "./ProductSalesClient";

export default async function ProductSalesPage({ params }: { params: Promise<{ companyId: string }> }) {
  const { companyId } = await params;
  
  const company = await prisma.company.findUnique({
    where: { id: companyId },
    include: {
      products: { orderBy: { createdAt: "asc" } },
      orderBookers: { orderBy: { name: "asc" } }
    }
  });

  if (!company) {
    notFound();
  }

  const sales = await prisma.productSale.findMany({
    where: { product: { companyId } },
    include: { product: true, orderBooker: true },
    orderBy: { date: "desc" }
  });

  return (
    <div className="max-w-[1400px] mx-auto">
      <ProductSalesClient 
        companyId={company.id}
        companyName={company.name}
        products={company.products}
        bookers={company.orderBookers}
        sales={sales}
      />
    </div>
  );
}
