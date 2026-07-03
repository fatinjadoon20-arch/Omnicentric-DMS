import { prisma } from "@/lib/prisma";
import CompanyClient from "./CompanyClient";

export const dynamic = "force-dynamic";

export default async function CompaniesPage() {
  const companies = await prisma.company.findMany({
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <CompanyClient companies={companies} />
    </div>
  );
}
