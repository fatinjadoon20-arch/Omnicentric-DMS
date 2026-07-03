export const dynamic = "force-dynamic";

import BookerSalariesClient from "./BookerSalariesClient";

export default async function BookerSalariesPage({ params }: { params: Promise<{ companyId: string }> }) {
  const resolvedParams = await params;
  return (
    <div className="max-w-[1500px] mx-auto space-y-6">
      <BookerSalariesClient companyId={resolvedParams.companyId} />
    </div>
  );
}
