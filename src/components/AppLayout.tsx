"use client";

import { usePathname } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import CommandPalette from "@/components/CommandPalette";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLoginPage = pathname === "/login";

  if (isLoginPage) {
    return <main className="w-full min-h-screen bg-slate-100/80">{children}</main>;
  }

  return (
    <div className="flex min-h-screen w-full bg-white text-black font-sans">
      <CommandPalette />
      <Sidebar />
      <main className="flex-1 p-4 sm:p-6 lg:p-8 bg-[#fafafa] overflow-y-auto">
        <div className="max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
