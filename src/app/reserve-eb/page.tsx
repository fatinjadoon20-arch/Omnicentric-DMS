export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import ReserveEbClient from "./ReserveEbClient";

export default async function ReserveEbPage() {
  // Ensure the singleton exists
  let reserve = await prisma.reserveEb.findFirst();
  
  if (!reserve) {
    reserve = await prisma.reserveEb.create({
      data: { balance: 0 }
    });
  }

  const transactions = await prisma.reserveEbTransaction.findMany({
    where: { reserveId: reserve.id },
    orderBy: { createdAt: "desc" }
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <ReserveEbClient reserve={reserve} transactions={transactions} />
    </div>
  );
}
