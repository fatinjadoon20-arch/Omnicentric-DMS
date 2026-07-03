import { prisma } from "@/lib/prisma";
import BookerClient from "./BookerClient";

export const dynamic = "force-dynamic";

export default async function BookersPage() {
  const bookers = await prisma.orderBooker.findMany({
    include: { company: true },
    orderBy: { createdAt: "desc" },
  });

  const companies = await prisma.company.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
  });

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Order Booker Management</h1>
      <p className="text-gray-600 mb-8">Assign field operators to manufacturing entities.</p>
      <BookerClient bookers={bookers} companies={companies} />
    </div>
  );
}
