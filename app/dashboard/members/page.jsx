"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import NotificationPanel from "@/components/NotificationPanel";

function formatDeadline(val) {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AccountMembersWorkloadPage() {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAccountWorkload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/members?scope=account", {
        cache: "no-store",
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data?.message || `Failed to load members (${res.status})`);
        setPeople([]);
        return;
      }

      const list = Array.isArray(data)
        ? data
        : data?.people || data?.members || data?.items || [];
      setPeople(list);
    } catch {
      setError("Failed to load members & workload");
      setPeople([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccountWorkload();
  }, [loadAccountWorkload]);

  return (
    <div
      style={{ width: "100%", maxWidth: "none", minHeight: "100vh" }}
      className="app-full-shell dashboard-page bg-[#090D16] text-slate-100"
    >
      <header
        style={{ width: "100%", maxWidth: "none" }}
        className="app-full-shell border-b border-slate-800/90 bg-[#0F1624]/80 backdrop-blur"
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
              className="text-sm font-semibold text-emerald-300"
            >
              All Members
            </Link>
            <Link
              href="/dashboard/audit-log"
              className="text-sm text-slate-300 transition hover:text-white"
            >
              Account Audit Log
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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Members &amp; Workload
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              All members, their roles in each project, and active tasks across your account.
            </p>
          </div>

          <button
            type="button"
            onClick={loadAccountWorkload}
            className="rounded-xl border border-slate-700 bg-[#0F1624] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-500 hover:text-white"
          >
            Refresh
          </button>
        </div>

        {error && (
          <p className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </p>
        )}

        {loading ? (
          <p className="mt-8 text-sm text-slate-400">
            Loading members and workload...
          </p>
        ) : people.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-800 bg-[#0F1624]/50 p-8 text-center text-xs text-slate-400">
            No members found across your projects yet.
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {people.map((person, idx) => {
              const activeTasks = Array.isArray(person.activeTasks)
                ? person.activeTasks
                : [];
              const projectRoles = Array.isArray(person.projectRoles)
                ? person.projectRoles
                : [];

              return (
                <div
                  key={person.email || person.id || `person-${idx}`}
                  className="rounded-2xl border border-slate-800 bg-[#0F1624]/80 p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-white">
                        {person.name || person.email}
                      </h2>
                      <p className="text-xs text-slate-400">{person.email}</p>
                    </div>
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
                      {activeTasks.length} active
                    </span>
                  </div>

                  {projectRoles.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {projectRoles.map((pr) => (
                        <span
                          key={pr.projectId || pr.projectTitle}
                          className="rounded-md border border-slate-800 bg-[#090D16] px-2 py-0.5 text-[10px] text-slate-300"
                        >
                          {pr.projectTitle}{" "}
                          <span className="font-semibold uppercase text-emerald-300">
                            • {pr.role || "MEMBER"}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 space-y-2">
                    {activeTasks.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-800/90 bg-[#090D16]/50 px-3.5 py-4 text-xs text-slate-500">
                        No active tasks assigned
                      </div>
                    ) : (
                      activeTasks.map((t, tIdx) => {
                        const dueStr = formatDeadline(t.deadline);
                        return (
                          <div
                            key={t.taskId || t.id || `task-${tIdx}`}
                            className="rounded-xl border border-slate-800 bg-[#090D16]/70 px-3.5 py-2.5 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-slate-100">
                                {t.title}
                              </span>
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                                {t.priority || "Medium"}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-400">
                              {t.projectTitle ? `${t.projectTitle} • ` : ""}
                              {t.status || "In Progress"}
                              {dueStr ? ` • Due ${dueStr}` : ""}
                            </p>
                          </div>
                        );
                      })
                    )}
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