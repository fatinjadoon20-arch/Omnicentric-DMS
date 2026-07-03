export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import DailyReportClient from "./DailyReportClient";

export default async function DailyReportPage() {
  const companies = await prisma.company.findMany({
    orderBy: { name: 'asc' },
    include: {
      bankAccounts: {
        where: { isAssetFinancing: false },
        orderBy: { name: 'asc' }
      }
    }
  });

  const reserveEb = await prisma.reserveEb.findFirst();

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <DailyReportClient companies={companies} reserveEbBalance={reserveEb?.balance || 0} />
    </div>
  );
}
