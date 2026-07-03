export const dynamic = "force-dynamic";

import Link from "next/link";
import CentralRoiReportClient from "@/app/CentralRoiReportClient";

export default function CentralReportPage() {
  return (
    <div className="max-w-7xl mx-auto space-y-6 py-6">
      <div className="flex items-center justify-between">
        <Link 
          href="/" 
          className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2 rounded-xl text-sm transition-colors shadow-sm"
        >
          &larr; Back to Dashboard
        </Link>
      </div>

      <CentralRoiReportClient />
    </div>
  );
}
