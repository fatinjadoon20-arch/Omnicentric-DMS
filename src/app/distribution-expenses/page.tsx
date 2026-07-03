export const dynamic = "force-dynamic";

import DistributionExpensesClient from "./DistributionExpensesClient";

export default function DistributionExpensesPage() {
  return (
    <div className="max-w-[1400px] mx-auto space-y-6">
      <DistributionExpensesClient />
    </div>
  );
}
