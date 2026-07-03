"use client";

import { useEffect, useState, useCallback } from "react";

type SyncStatus = {
  isOnline: boolean;
  lastSyncedAt: string | null;
  lastStatus: "SUCCESS" | "FAILED" | "PARTIAL" | "NEVER";
  rowsSynced: number;
  errorMsg?: string;
};

function timeAgo(dateStr: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function SyncStatus() {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [syncing, setSyncing] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/sync/status");
      if (res.ok) setStatus(await res.json());
    } catch {}
  }, []);

  const triggerSync = useCallback(async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await fetch("/api/sync", { method: "POST" });
      await fetchStatus();
    } finally {
      setSyncing(false);
    }
  }, [syncing, fetchStatus]);

  // Poll status every 30s
  useEffect(() => {
    fetchStatus();
    const statusInterval = setInterval(fetchStatus, 30_000);
    return () => clearInterval(statusInterval);
  }, [fetchStatus]);

  // Auto-sync every 60s if online
  useEffect(() => {
    const syncInterval = setInterval(() => {
      if (status?.isOnline) triggerSync();
    }, 60_000);
    return () => clearInterval(syncInterval);
  }, [status?.isOnline, triggerSync]);

  // Indicator dot color and label
  const isOnline = status?.isOnline ?? false;
  const lastStatus = status?.lastStatus ?? "NEVER";

  let dotColor = "bg-slate-400";
  let label = "Offline";
  let tooltip = "No internet connection — working offline";

  if (syncing) {
    dotColor = "bg-blue-400 animate-pulse";
    label = "Syncing...";
    tooltip = "Syncing local data to cloud...";
  } else if (isOnline && lastStatus === "SUCCESS") {
    dotColor = "bg-emerald-400";
    label = status?.lastSyncedAt ? `Synced ${timeAgo(status.lastSyncedAt)}` : "Synced";
    tooltip = `Last synced: ${status?.lastSyncedAt ? new Date(status.lastSyncedAt).toLocaleString() : "—"} · ${status?.rowsSynced ?? 0} rows`;
  } else if (isOnline && lastStatus === "FAILED") {
    dotColor = "bg-rose-400";
    label = "Sync Failed";
    tooltip = status?.errorMsg ?? "Sync failed — will retry automatically";
  } else if (isOnline && lastStatus === "NEVER") {
    dotColor = "bg-amber-400 animate-pulse";
    label = "Waiting to sync";
    tooltip = "Online — first sync pending";
  } else if (!isOnline) {
    dotColor = "bg-slate-400";
    label = status?.lastSyncedAt ? `Offline · ${timeAgo(status.lastSyncedAt)}` : "Offline";
    tooltip = "Working offline — data saved locally";
  }

  return (
    <button
      onClick={triggerSync}
      disabled={syncing || !isOnline}
      title={tooltip}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-800/40 transition-colors text-left w-full group disabled:cursor-default"
    >
      <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
      <span className="text-[11px] font-semibold text-slate-400 group-hover:text-slate-300 truncate transition-colors">
        {label}
      </span>
      {isOnline && !syncing && (
        <svg
          className="ml-auto w-3 h-3 text-slate-600 group-hover:text-slate-400 shrink-0 transition-colors"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2.5}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      )}
    </button>
  );
}
