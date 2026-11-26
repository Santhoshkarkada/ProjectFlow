"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import NotificationPanel from "@/components/NotificationPanel";

export default function MembersWorkloadPage() {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/members", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to load members");
        return;
      }
      const list = Array.isArray(data)
        ? data
        : data.people || data.members || data.users || [];
      setPeople(list);
    } catch {
      setError("Failed to load members");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  return (
    <div
      style={{ width: "100%", maxWidth: "none", minHeight: "100vh" }}
      className="app-full-shell dashboard-page bg-slate-950 text-slate-100"
    >
      <header
        style={{ width: "100%", maxWidth: "none" }}
        className="app-full-shell border-b border-slate-800/90 bg-slate-900/80 backdrop-blur"
      >
        <div
          style={{
            width: "100%",
            maxWidth: "none",
            padding: "16px clamp(16px, 2.5vw, 40px)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "24px",
            }}
          >
            <Link
              href="/dashboard"
              className="text-lg font-bold tracking-tight text-white"
            >
              ProjectFlow
            </Link>
            <Link
              href="/dashboard/projects"
              className="text-sm text-slate-300 transition hover:text-white"
            >
              Projects
            </Link>
            <Link
              href="/dashboard/members"
              className="text-sm font-medium text-indigo-300 transition hover:text-white"
            >
              Members & Workload
            </Link>
            <Link
              href="/dashboard/audit-log"
              className="text-sm text-slate-300 transition hover:text-white"
            >
              Audit Log
            </Link>
            <Link
              href="/dashboard/notifications"
              className="text-sm text-slate-300 transition hover:text-white"
            >
              Deadlines & Alerts
            </Link>
          </div>
          <NotificationPanel />
        </div>
      </header>

      <main
        style={{
          width: "100%",
          maxWidth: "none",
          padding: "clamp(16px, 2.5vw, 40px)",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
            marginBottom: "24px",
          }}
        >
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Members & Workload
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Active task distribution and assigned deadlines across team members
            </p>
          </div>
          <button
            type="button"
            onClick={loadMembers}
            className="rounded-xl border border-slate-700/90 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-indigo-500 hover:text-white"
          >
            Refresh
          </button>
        </div>

        {error && (
          <p
            style={{ marginBottom: "20px" }}
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300"
          >
            {error}
          </p>
        )}

        {loading ? (
          <p className="mt-8 text-sm text-slate-400">Loading workload...</p>
        ) : people.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-10 text-center text-xs text-slate-400">
            No team members found.
          </div>
        ) : (
          <div className="fluid-grid-auto">
            {people.map((person, idx) => {
              const activeTasks = Array.isArray(person.activeTasks)
                ? person.activeTasks
                : Array.isArray(person.tasks)
                ? person.tasks
                : [];

              return (
                <div
                  key={person._id || person.email || `member-${idx}`}
                  style={{ padding: "20px", borderRadius: "16px" }}
                  className="flex flex-col justify-between border border-slate-800 bg-slate-900/85 text-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-semibold text-white">
                          {person.name || person.email || "Team Member"}
                        </h2>
                        {person.email && (
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {person.email}
                          </p>
                        )}
                      </div>
                      <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-300">
                        {activeTasks.length} active
                      </span>
                    </div>

                    <div className="mt-4 flex flex-col gap-2">
                      {activeTasks.length === 0 ? (
                        <p className="rounded-lg border border-dashed border-slate-800 p-3 text-[11px] text-slate-500">
                          No active tasks assigned
                        </p>
                      ) : (
                        activeTasks.map((t, tIdx) => (
                          <div
                            key={t.taskId || `t-${tIdx}`}
                            className="rounded-lg border border-slate-800/90 bg-slate-950/90 px-3 py-2 text-[11px]"
                          >
                            <p className="font-medium text-white">{t.title}</p>
                            <span className="text-slate-400">
                              {t.projectTitle || "Project"} •{" "}
                              {t.status || "In Progress"}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}