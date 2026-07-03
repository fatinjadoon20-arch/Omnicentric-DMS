export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import AttendanceClient from "./AttendanceClient";

export default async function AttendancePage() {
  const employees = await prisma.orderBooker.findMany({
    orderBy: [
      { designation: 'asc' },
      { name: 'asc' }
    ]
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <AttendanceClient employees={employees} />
    </div>
  );
}
