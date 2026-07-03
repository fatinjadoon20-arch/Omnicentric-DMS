export const dynamic = "force-dynamic";

import { Suspense } from "react";
import CompanyExpensesClient from "./CompanyExpensesClient";

export default function CompanyExpensesPage() {
  return (
    <div className="max-w-[1500px] mx-auto space-y-6">
      <Suspense fallback={<div className="p-10 text-center font-bold text-slate-500">Loading company expenses...</div>}>
        <CompanyExpensesClient />
      </Suspense>
    </div>
  );
}
