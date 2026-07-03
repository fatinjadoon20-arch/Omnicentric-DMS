"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

interface CommandItem {
  id: string;
  title: string;
  category: string;
  icon: string;
  href: string;
}

const COMMAND_ITEMS: CommandItem[] = [
  { id: "dash", title: "Dashboard Overview", category: "Core Operations", icon: "📊", href: "/" },
  { id: "comp", title: "Companies Directory", category: "Core Operations", icon: "🏢", href: "/companies" },
  { id: "cash", title: "End of Day Cash Overview", category: "Global Ledgers", icon: "💵", href: "/cash-overview" },
  { id: "res", title: "Reserve EB Ledger", category: "Global Ledgers", icon: "🏦", href: "/reserve-eb" },
  { id: "book", title: "All Order Bookers", category: "Global Ledgers", icon: "🧑‍💼", href: "/bookers" },
  { id: "trans", title: "Global Financial Log", category: "Global Ledgers", icon: "📜", href: "/transactions" },
  { id: "att", title: "Daily Staff Attendance", category: "HR & Payroll", icon: "⏱️", href: "/hr/attendance" },
  { id: "sal", title: "Staff Salaries Dashboard", category: "HR & Payroll", icon: "💰", href: "/hr/salaries" },
  { id: "veh", title: "Vehicle Expenses Log", category: "Logistics", icon: "🚚", href: "/vehicles" },
  { id: "dist", title: "Distribution Expenses Split", category: "Distribution", icon: "📤", href: "/distribution-expenses" },
  { id: "cexp", title: "Company Expenses & ROI", category: "Distribution", icon: "📈", href: "/company-expenses" },
  { id: "cent", title: "Central ROI Report", category: "Reports", icon: "🎯", href: "/central-report" },
];

export default function CommandPalette() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const router = useRouter();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsOpen(prev => !prev);
      }
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };

    const handleCustomOpen = () => setIsOpen(true);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("open-command-palette", handleCustomOpen);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("open-command-palette", handleCustomOpen);
    };
  }, [isOpen]);

  const filteredItems = COMMAND_ITEMS.filter(item =>
    item.title.toLowerCase().includes(query.toLowerCase()) ||
    item.category.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleSelect = (item: CommandItem) => {
    setIsOpen(false);
    setQuery("");
    router.push(item.href);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div 
        className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Search Bar Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/80">
          <span className="text-slate-400 text-lg">🔍</span>
          <input
            type="text"
            autoFocus
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex(i => (i + 1) % (filteredItems.length || 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex(i => (i - 1 + (filteredItems.length || 1)) % (filteredItems.length || 1));
              } else if (e.key === "Enter" && filteredItems[selectedIndex]) {
                e.preventDefault();
                handleSelect(filteredItems[selectedIndex]);
              }
            }}
            placeholder="Search commands, reports, ledgers... (Press Esc to close)"
            className="w-full bg-transparent text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
          <span className="px-2 py-1 text-[10px] font-black uppercase bg-slate-200 text-slate-600 rounded border border-slate-300 tracking-wider">
            ESC
          </span>
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto p-2 divide-y divide-slate-100">
          {filteredItems.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-sm font-medium">
              No results found for &quot;{query}&quot;.
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all ${
                    isSelected ? "bg-indigo-50 border border-indigo-200/80 text-indigo-950 shadow-sm" : "hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xl">{item.icon}</span>
                    <div>
                      <div className="text-sm font-bold">{item.title}</div>
                      <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">{item.category}</div>
                    </div>
                  </div>
                  {isSelected && (
                    <span className="text-xs font-bold text-indigo-600 bg-indigo-100/80 px-2 py-1 rounded">
                      Jump &rarr;
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer Hint */}
        <div className="px-4 py-2.5 bg-slate-100/80 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 font-medium">
          <span>Navigation: <kbd className="font-mono font-bold text-slate-700 bg-white px-1 py-0.5 rounded shadow-xs border">↑</kbd> <kbd className="font-mono font-bold text-slate-700 bg-white px-1 py-0.5 rounded shadow-xs border">↓</kbd> to navigate, <kbd className="font-mono font-bold text-slate-700 bg-white px-1 py-0.5 rounded shadow-xs border">Enter</kbd> to select</span>
          <span>Tip: Press <kbd className="font-mono font-bold text-slate-700 bg-white px-1 py-0.5 rounded shadow-xs border">Ctrl</kbd> + <kbd className="font-mono font-bold text-slate-700 bg-white px-1 py-0.5 rounded shadow-xs border">K</kbd> anywhere</span>
        </div>
      </div>
    </div>
  );
}
