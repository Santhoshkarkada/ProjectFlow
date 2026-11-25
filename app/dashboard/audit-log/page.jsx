"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import NotificationPanel from "@/components/NotificationPanel";

function formatTimestamp(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getActionBadge(action) {
  switch (action) {
    case "task_deleted":
      return "border-rose-500/40 bg-rose-500/15 text-rose-300";
    case "task_assigned":
    case "task_reassigned":
      return "border-indigo-500/40 bg-indigo-500/15 text-indigo-300";
    case "member_role_updated":
      return "border-purple-500/40 bg-purple-500/15 text-purple-300";
    case "task_deadline_changed":
      return "border-amber-500/40 bg-amber-500/15 text-amber-300";
    default:
      return "border-slate-700 bg-slate-800 text-slate-300";
  }
}

export default function ProjectAuditLogPage() {
  const searchParams = useSearchParams();
  const initialProjectId = searchParams?.get("projectId") || "all";

  const [logs, setLogs] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const [selectedAction, setSelectedAction] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const queryProj = searchParams?.get("projectId");
    if (queryProj) {
      setSelectedProjectId(queryProj);
    }
  }, [searchParams]);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    setInfoMessage("");
    try {
      const params = new URLSearchParams();
      if (selectedProjectId !== "all") params.set("projectId", selectedProjectId);
      if (selectedAction !== "all") params.set("action", selectedAction);
      if (search.trim()) params.set("q", search.trim());

      const res = await fetch(`/api/audit-logs?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to load audit log");
      } else {
        setLogs(data.logs || []);
        setProjects(data.projects || []);
        if (data.message) setInfoMessage(data.message);
      }
    } catch {
      setError("Failed to load audit log");
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId, selectedAction, search]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const activeProjectInfo = projects.find(
    (p) => p.projectId === selectedProjectId
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 px-6 py-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="text-lg font-bold text-white">
              ProjectFlow
            </Link>
            <Link
              href="/dashboard/projects"
              className="text-sm text-slate-300 hover:text-white"
            >
              Projects
            </Link>
            <Link
              href="/dashboard/members"
              className="text-sm text-slate-300 hover:text-white"
            >
              Members & Workload
            </Link>
            <Link
              href="/dashboard/audit-log"
              className="text-sm font-semibold text-indigo-300"
            >
              Audit Log
            </Link>
          </div>
          <NotificationPanel />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-white">
                {activeProjectInfo
                  ? `${activeProjectInfo.projectTitle} — Audit Log`
                  : "Project Audit Log"}
              </h1>
              <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                Read-Only • Tamper-Protected
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Visible to owners, co-owners, admins, and members — entries cannot
              be edited or deleted by anyone
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {selectedProjectId !== "all" && (
              <Link
                href={`/dashboard/projects/${selectedProjectId}`}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:text-white"
              >
                ← Back to Board
              </Link>
            )}
            <button
              type="button"
              onClick={loadLogs}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-indigo-500 hover:text-white"
            >
              Refresh Log
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All My Projects</option>
              {projects.map((p) => (
                <option key={p.projectId} value={p.projectId}>
                  {p.projectTitle} ({p.role})
                </option>
              ))}
            </select>

            <select
              value={selectedAction}
              onChange={(e) => setSelectedAction(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All Actions</option>
              <option value="task_assigned">Assignments</option>
              <option value="task_reassigned">Reassignments</option>
              <option value="task_deleted">Deletions</option>
              <option value="task_status_changed">Stage Moves</option>
              <option value="task_deadline_changed">Deadline Changes</option>
              <option value="member_role_updated">Role Changes</option>
            </select>
          </div>

          <input
            type="text"
            placeholder="Search actor, assignee, task, or details..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </p>
        )}

        {infoMessage && (
          <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            {infoMessage}
          </p>
        )}

        {loading ? (
          <p className="mt-6 text-sm text-slate-400">Loading audit log...</p>
        ) : logs.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-center text-sm text-slate-400">
            No audit log entries recorded yet.
          </div>
        ) : (
          <div className="mt-6 space-y-2.5">
            {logs.map((entry) => (
              <div
                key={entry._id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-3 text-xs"
              >
                <div className="min-w-[240px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold uppercase ${getActionBadge(
                        entry.action
                      )}`}
                    >
                      {entry.action.replace(/_/g, " ")}
                    </span>
                    <span className="font-semibold text-white">
                      {entry.details}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                    <span>
                      By:{" "}
                      <strong className="text-slate-200">
                        {entry.actorEmail}
                      </strong>{" "}
                      ({entry.actorRole})
                    </span>
                    {entry.targetEmail && (
                      <span>
                        Target:{" "}
                        <strong className="text-indigo-300">
                          {entry.targetEmail}
                        </strong>
                      </span>
                    )}
                    <span>
                      Project:{" "}
                      <Link
                        href={`/dashboard/projects/${entry.projectId}`}
                        className="text-slate-200 hover:underline"
                      >
                        {entry.projectTitle}
                      </Link>
                    </span>
                  </div>
                </div>

                <div className="shrink-0 text-right text-[11px] text-slate-400 tabular-nums">
                  {formatTimestamp(entry.createdAt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}