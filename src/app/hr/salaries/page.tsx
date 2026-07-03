export const dynamic = "force-dynamic";

import SalariesClient from "./SalariesClient";

export default function SalariesPage() {
  return (
    <div className="max-w-[1400px] mx-auto space-y-6">
      <SalariesClient />
    </div>
  );
}
