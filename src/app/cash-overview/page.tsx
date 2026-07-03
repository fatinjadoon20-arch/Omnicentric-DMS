export const dynamic = "force-dynamic";

import CashOverviewClient from "./CashOverviewClient";
import { prisma } from "@/lib/prisma";

export default async function CashOverviewPage() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const initialBreakdowns = await prisma.cashBreakdown.findMany({
    where: {
      dailySheet: {
        date: {
          gte: today,
          lte: endOfDay,
        }
      }
    },
    include: {
      dailySheet: {
        include: {
          orderBooker: {
            include: {
              company: true
            }
          }
        }
      }
    }
  });

  return <CashOverviewClient initialBreakdowns={JSON.parse(JSON.stringify(initialBreakdowns))} />;
}
