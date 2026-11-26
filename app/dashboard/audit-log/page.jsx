"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import NotificationPanel from "@/components/NotificationPanel";

async function parseSafeJson(res) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { message: text || `HTTP ${res.status}` };
  }
}

function formatActionLabel(action) {
  const raw = String(action || "activity").trim();
  if (!raw) return "Activity";
  return raw
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getActionBadgeStyle(action) {
  const normalized = String(action || "").toLowerCase();
  if (normalized.includes("delete") || normalized.includes("remove")) {
    return "border-rose-500/35 bg-rose-500/15 text-rose-300";
  }
  if (normalized.includes("create") || normalized.includes("assign")) {
    return "border-indigo-500/35 bg-indigo-500/15 text-indigo-300";
  }
  if (
    normalized.includes("move") ||
    normalized.includes("stage") ||
    normalized.includes("status")
  ) {
    return "border-amber-500/35 bg-amber-500/15 text-amber-300";
  }
  return "border-slate-700 bg-slate-800/90 text-slate-200";
}

function getTaskName(entry) {
  const meta = entry?.metadata || entry?.details || entry?.payload || {};
  return (
    entry?.taskTitle ||
    entry?.taskName ||
    meta?.taskTitle ||
    meta?.taskName ||
    meta?.title ||
    entry?.targetTitle ||
    null
  );
}

function getProjectName(entry) {
  const meta = entry?.metadata || entry?.details || entry?.payload || {};
  return (
    entry?.projectTitle ||
    entry?.projectName ||
    meta?.projectTitle ||
    meta?.projectName ||
    null
  );
}

function getAssigneeInfo(entry) {
  const meta = entry?.metadata || entry?.details || entry?.payload || {};
  const assignedTo =
    entry?.assigneeEmail ||
    entry?.assignedTo ||
    entry?.newAssignee ||
    meta?.assigneeEmail ||
    meta?.assignedTo ||
    meta?.newAssignee ||
    meta?.to ||
    entry?.to ||
    null;

  const previousAssignee =
    entry?.oldAssignee ||
    meta?.oldAssignee ||
    meta?.previousAssignee ||
    meta?.from ||
    entry?.from ||
    null;

  return { assignedTo, previousAssignee };
}

function getChangeSummary(entry, assigneeInfo) {
  const meta = entry?.metadata || entry?.details || entry?.payload || {};
  if (entry?.message || entry?.description || meta?.message) {
    return entry.message || entry.description || meta.message;
  }

  const parts = [];
  if (assigneeInfo.previousAssignee && assigneeInfo.assignedTo) {
    parts.push(
      `Reassigned: ${assigneeInfo.previousAssignee} → ${assigneeInfo.assignedTo}`
    );
  }
  if (meta?.status || entry?.status) {
    parts.push(`Stage: ${meta?.status || entry?.status}`);
  }
  if (meta?.priority || entry?.priority) {
    parts.push(`Priority: ${meta?.priority || entry?.priority}`);
  }

  return parts.join(" • ") || null;
}

export default function AuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterType, setFilterType] = useState("all");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const endpoints = ["/api/audit-log", "/api/audit", "/api/audit-logs"];
      let loaded = false;
      let lastMessage = "Failed to load audit log";

      for (const url of endpoints) {
        const res = await fetch(url, { cache: "no-store" });
        const data = await parseSafeJson(res);

        if (res.ok) {
          const list = Array.isArray(data)
            ? data
            : data.logs || data.auditLogs || data.entries || data.data || [];
          setLogs(Array.isArray(list) ? list : []);
          loaded = true;
          break;
        }

        lastMessage =
          data.message || data.error || `HTTP ${res.status} from ${url}`;
        if (res.status !== 404) {
          break;
        }
      }

      if (!loaded) {
        setLogs([]);
        setError(lastMessage);
      }
    } catch (err) {
      setLogs([]);
      setError(err?.message || "Failed to load audit log");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const visibleLogs = useMemo(() => {
    if (filterType === "all") return logs;
    return logs.filter((entry) => {
      const act = String(entry?.action || entry?.type || "").toLowerCase();
      if (filterType === "deleted") {
        return act.includes("delete") || act.includes("remove");
      }
      if (filterType === "reassigned") {
        return act.includes("reassign") || act.includes("assign");
      }
      return true;
    });
  }, [logs, filterType]);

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
              className="text-sm text-slate-300 transition hover:text-white"
            >
              Members & Workload
            </Link>
            <Link
              href="/dashboard/audit-log"
              className="text-sm font-medium text-indigo-300 transition hover:text-white"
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
              Audit Log
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Immutable history of deleted tasks, assignees, stage moves, and updates
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {[
              { id: "all", label: `All (${logs.length})` },
              { id: "deleted", label: "Deleted Tasks" },
              { id: "reassigned", label: "Assignments" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`rounded-xl border px-3 py-1.5 font-medium transition ${
                  filterType === tab.id
                    ? "border-indigo-500 bg-indigo-600 text-white"
                    : "border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}

            <button
              type="button"
              onClick={loadLogs}
              className="rounded-xl border border-slate-700/90 bg-slate-900 px-4 py-1.5 font-medium text-slate-200 transition hover:border-indigo-500 hover:text-white"
            >
              Refresh
            </button>
          </div>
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
          <p className="mt-8 text-sm text-slate-400">Loading audit log...</p>
        ) : visibleLogs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-10 text-center text-xs text-slate-400">
            No audit log entries match this view yet.
          </div>
        ) : (
          <div className="fluid-grid-auto">
            {visibleLogs.map((entry, idx) => {
              const actionCode = entry.action || entry.type || "activity";
              const taskName = getTaskName(entry);
              const projectName = getProjectName(entry);
              const assigneeInfo = getAssigneeInfo(entry);
              const changeSummary = getChangeSummary(entry, assigneeInfo);
              const isDelete =
                String(actionCode).toLowerCase().includes("delete") ||
                String(actionCode).toLowerCase().includes("remove");

              return (
                <div
                  key={entry._id || entry.id || `log-${idx}`}
                  style={{ padding: "18px", borderRadius: "14px" }}
                  className="flex flex-col justify-between border border-slate-800/90 bg-slate-900/85 text-xs transition hover:border-slate-700"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${getActionBadgeStyle(
                          actionCode
                        )}`}
                      >
                        {formatActionLabel(actionCode)}
                      </span>
                      {projectName && (
                        <span className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                          {projectName}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-3 text-sm font-semibold text-white">
                      {taskName
                        ? isDelete
                          ? `Deleted task: "${taskName}"`
                          : `Task: "${taskName}"`
                        : formatActionLabel(actionCode)}
                    </h2>

                    <p className="mt-1.5 text-xs text-slate-300">
                      Assigned to:{" "}
                      <strong className="font-medium text-indigo-300">
                        {assigneeInfo.assignedTo || "Unassigned"}
                      </strong>
                    </p>

                    {changeSummary && (
                      <p className="mt-1 text-xs text-slate-400">
                        {changeSummary}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400">
                    <span>
                      By: {entry.actorEmail || entry.userEmail || "System"}
                    </span>
                    <span>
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
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}