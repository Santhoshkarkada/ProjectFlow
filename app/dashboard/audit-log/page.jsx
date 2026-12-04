"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import NotificationPanel from "@/components/NotificationPanel";

function formatPerson(email) {
  const clean = String(email || "").trim();
  return clean || "Unassigned";
}

function buildEntryDetails(entry) {
  const parts = [];

  if (entry.detail || entry.message) {
    parts.push(entry.detail || entry.message);
  } else {
    const prevAssignee =
      entry.previousAssigneeEmail ?? entry.fromAssignee ?? entry.oldAssignee;
    const nextAssignee =
      entry.newAssigneeEmail ??
      entry.toAssignee ??
      entry.newAssignee ??
      entry.assigneeEmail;

    if (prevAssignee !== undefined || nextAssignee) {
      if (
        prevAssignee !== undefined &&
        String(prevAssignee || "").toLowerCase().trim() !==
          String(nextAssignee || "").toLowerCase().trim()
      ) {
        parts.push(
          `Assignee: ${formatPerson(prevAssignee)} → ${formatPerson(
            nextAssignee
          )}`
        );
      } else if (nextAssignee) {
        parts.push(`Assigned to: ${formatPerson(nextAssignee)}`);
      }
    }

    const prevStage = entry.previousStatus ?? entry.fromStage ?? entry.oldStage;
    const nextStage = entry.newStatus ?? entry.toStage ?? entry.newStage;
    if (prevStage && nextStage && prevStage !== nextStage) {
      parts.push(`Stage: ${prevStage} → ${nextStage}`);
    }
  }

  return parts;
}

function AuditLogContent() {
  const searchParams = useSearchParams();
  const rawProjectId = String(searchParams.get("projectId") || "").trim();
  const projectId =
    rawProjectId && rawProjectId !== "all" && rawProjectId !== "undefined"
      ? rawProjectId
      : "";

  const [logs, setLogs] = useState([]);
  const [projectTitle, setProjectTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const url = projectId
        ? `/api/audit-logs?projectId=${encodeURIComponent(projectId)}`
        : "/api/audit-logs";

      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();

      if (!res.ok) {
        setError(data?.message || `Failed to load audit logs (${res.status})`);
        setLogs([]);
        return;
      }

      const list = Array.isArray(data)
        ? data
        : data?.logs || data?.auditLogs || data?.items || [];

      const filtered = projectId
        ? list.filter((item) => String(item?.projectId || "") === projectId)
        : list;

      setLogs(filtered);
      setProjectTitle(data?.projectTitle || "");
    } catch {
      setError("Failed to load audit logs");
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const isProjectScope = Boolean(projectId);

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
              className="text-sm text-slate-300 transition hover:text-white"
            >
              Members
            </Link>
            <Link
              href="/dashboard/audit-log"
              className={`text-sm transition ${
                !isProjectScope
                  ? "font-semibold text-emerald-300"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Account Audit Log
            </Link>
            {isProjectScope && (
              <Link
                href={`/dashboard/projects/${encodeURIComponent(projectId)}`}
                className="text-sm text-slate-300 transition hover:text-white"
              >
                Back to Board
              </Link>
            )}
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
              {isProjectScope
                ? `${projectTitle || "Project"} — Project Audit Log`
                : "Account Audit Log"}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {isProjectScope
                ? "Showing activity strictly for this specific project."
                : "Showing activity across all projects in your account."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <button
              type="button"
              onClick={loadLogs}
              className="rounded-xl border border-slate-700 bg-[#0F1624] px-3.5 py-2 font-medium text-slate-200 transition hover:border-emerald-500 hover:text-white"
            >
              Refresh
            </button>
            {isProjectScope ? (
              <Link
                href="/dashboard/audit-log"
                className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 font-medium text-emerald-200 transition hover:bg-emerald-500/25 hover:text-white"
              >
                View Account Audit Log
              </Link>
            ) : (
              <Link
                href="/dashboard/projects"
                className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white transition hover:bg-emerald-500"
              >
                All Projects
              </Link>
            )}
          </div>
        </div>

        {error && (
          <p className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </p>
        )}

        {loading ? (
          <p className="mt-8 text-sm text-slate-400">Loading audit logs...</p>
        ) : logs.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-800 bg-[#0F1624]/50 p-8 text-center text-xs text-slate-400">
            {isProjectScope
              ? "No audit events recorded for this specific project yet."
              : "No account audit events found yet."}
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {logs.map((entry, idx) => {
              const details = buildEntryDetails(entry);
              const currentAssignee =
                entry.newAssigneeEmail || entry.assigneeEmail || "";

              return (
                <div
                  key={entry._id || entry.id || `log-${idx}`}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0F1624]/80 px-4 py-3.5 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                        {entry.action || "ACTIVITY"}
                      </span>
                      <span className="font-semibold text-white">
                        {entry.taskTitle || "Task update"}
                      </span>
                      {currentAssignee && (
                        <span className="rounded-md border border-slate-700 bg-[#090D16] px-2 py-0.5 text-[10px] text-slate-300">
                          Assigned: {currentAssignee}
                        </span>
                      )}
                    </div>

                    {details.length > 0 && (
                      <p className="text-xs font-medium text-emerald-200/90">
                        {details.join(" • ")}
                      </p>
                    )}

                    <p className="text-[11px] text-slate-400">
                      Project: {entry.projectTitle || projectTitle || "Project"}
                      {entry.actorEmail ? ` • Changed by: ${entry.actorEmail}` : ""}
                    </p>
                  </div>

                  <span className="text-[11px] text-slate-400">
                    {entry.createdAt
                      ? new Date(entry.createdAt).toLocaleString([], {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : ""}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default function AuditLogPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#090D16] p-8 text-sm text-slate-400">
          Loading audit log...
        </div>
      }
    >
      <AuditLogContent />
    </Suspense>
  );
}