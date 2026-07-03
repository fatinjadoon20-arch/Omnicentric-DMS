export const dynamic = "force-dynamic";

import { PrismaClient } from "@prisma/client";
import { notFound } from "next/navigation";
import BookerDetailClient from "./BookerDetailClient";

const prisma = new PrismaClient();

export default async function BookerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  
  const booker = await prisma.orderBooker.findUnique({
    where: { id },
  });

  if (!booker) {
    notFound();
  }

  const ledger = await prisma.bookerSalesLedger.findMany({
    where: { bookerId: id },
    orderBy: { createdAt: "desc" }
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <BookerDetailClient booker={booker} ledger={ledger} />
    </div>
  );
}
