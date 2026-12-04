"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

export default function NotificationPanel() {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentItems, setRecentItems] = useState([]);

  const fetchSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const list = data.notifications || [];
      setRecentItems(list.slice(0, 4));
      setUnreadCount(list.filter((n) => !n.read).length);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <Link
          href="/dashboard/notifications"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0F1624] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500 hover:text-white"
        >
          <span>🔔</span>
          <span>Deadlines & Alerts</span>
          {unreadCount > 0 && (
            <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
              {unreadCount}
            </span>
          )}
        </Link>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle quick alerts preview"
          className="rounded-xl border border-slate-800 bg-[#0F1624]/80 px-2.5 py-1.5 text-xs text-slate-400 transition hover:border-slate-700 hover:text-white"
        >
          {open ? "▲" : "▼"}
        </button>
      </div>

      {open && (
        <div
          style={{ width: "320px", borderRadius: "16px" }}
          className="fixed right-4 top-16 z-50 border border-slate-700 bg-[#0F1624] p-4 shadow-2xl sm:absolute sm:right-0 sm:top-11"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div>
              <p className="text-xs font-semibold text-white">
                Task & Deadline Panel
              </p>
              <p className="text-[11px] text-slate-400">
                {unreadCount} unread alert{unreadCount === 1 ? "" : "s"}
              </p>
            </div>
            <Link
              href="/dashboard/notifications"
              onClick={() => setOpen(false)}
              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-500"
            >
              Full Page →
            </Link>
          </div>

          <div className="mt-3 space-y-2">
            {recentItems.length === 0 ? (
              <p className="py-3 text-center text-xs text-slate-400">
                No recent alerts. Open full page to see all assigned tasks &
                deadlines.
              </p>
            ) : (
              recentItems.map((item) => (
                <div
                  key={item._id}
                  className="rounded-xl border border-slate-800 bg-[#090D16]/90 px-3 py-2 text-xs"
                >
                  <p className="line-clamp-2 font-medium text-slate-100">
                    {item.message}
                  </p>
                  {item.projectTitle && (
                    <p className="mt-0.5 text-[10px] text-emerald-300">
                      {item.projectTitle}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}