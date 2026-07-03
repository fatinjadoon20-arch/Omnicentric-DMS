export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import TransactionsClient from "./TransactionsClient";

export default async function TransactionsPage() {
  const recentSheets = await prisma.dailySheet.findMany({
    orderBy: { date: "desc" },
    take: 50,
    include: {
      orderBooker: {
        include: { company: true }
      },
      transactions: {
        include: { bankAccount: true }
      }
    }
  });

  // Serialize Prisma Date objects for Client Component hydration
  const serializedSheets = JSON.parse(JSON.stringify(recentSheets));

  return <TransactionsClient initialSheets={serializedSheets} />;
}
