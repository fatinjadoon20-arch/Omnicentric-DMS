export const dynamic = "force-dynamic";

import VehiclesClient from "./VehiclesClient";

export default function VehiclesPage() {
  return (
    <div className="max-w-[1600px] mx-auto space-y-6">
      <VehiclesClient />
    </div>
  );
}
