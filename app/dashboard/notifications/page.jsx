"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import NotificationPanel from "@/components/NotificationPanel";

function formatCountdown(deadline) {
  if (!deadline) return null;
  const target = new Date(deadline).getTime();
  if (Number.isNaN(target)) return null;

  const diffMs = target - Date.now();
  const absMs = Math.abs(diffMs);
  const totalHours = Math.floor(absMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;

  const label = days > 0 ? `${days}d ${hours}h` : `${Math.max(1, hours)}h`;
  return {
    text: diffMs < 0 ? `Overdue by ${label}` : `Due in ${label}`,
    isOverdue: diffMs < 0,
    isSoon: diffMs >= 0 && diffMs <= 48 * 60 * 60 * 1000,
  };
}

function formatExactDeadline(deadline) {
  if (!deadline) return "No deadline set";
  const d = new Date(deadline);
  if (Number.isNaN(d.getTime())) return "No deadline set";
  return d.toLocaleString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getPriorityPill(priority) {
  switch (priority) {
    case "High":
      return "border-rose-500/30 bg-rose-500/10 text-rose-300";
    case "Low":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
    default:
      return "border-amber-500/30 bg-amber-500/10 text-amber-300";
  }
}

function isCompletedStage(stageName) {
  return /^(done|completed|complete|closed|finished)$/i.test(
    String(stageName || "").trim()
  );
}

export default function NotificationsAndDeadlinesPage() {
  const { data: session, status: sessionStatus } = useSession();
  const currentUserEmail = (session?.user?.email || "").toLowerCase().trim();

  const [notifications, setNotifications] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [alertFilter, setAlertFilter] = useState("all");
  const [markingAll, setMarkingAll] = useState(false);

  const loadData = useCallback(async () => {
    if (sessionStatus === "loading") return;

    setLoading(true);
    setError("");
    try {
      const [notifRes, membersRes] = await Promise.all([
        fetch("/api/notifications", { cache: "no-store" }),
        fetch("/api/members", { cache: "no-store" }),
      ]);

      const notifData = await notifRes.json();
      if (notifRes.ok) {
        const list = Array.isArray(notifData)
          ? notifData
          : notifData.notifications || notifData.data || [];
        setNotifications(
          list.map((n, i) => ({
            ...n,
            _id: n._id || n.id || `notif-${i}`,
            read: Boolean(n.read ?? n.isRead ?? false),
          }))
        );
      } else {
        setError(notifData.message || "Failed to load notifications");
      }

      if (membersRes.ok) {
        const membersData = await membersRes.json();
        const people = Array.isArray(membersData)
          ? membersData
          : membersData.people || membersData.members || membersData.users || [];
        const me = people.find(
          (p) => (p.email || "").toLowerCase().trim() === currentUserEmail
        );
        const myActive = Array.isArray(me?.activeTasks)
          ? me.activeTasks
          : Array.isArray(me?.tasks)
          ? me.tasks
          : [];
        setTasks(myActive.filter((t) => !isCompletedStage(t.status)));
      }
    } catch {
      setError("Failed to load tasks and notifications");
    } finally {
      setLoading(false);
    }
  }, [currentUserEmail, sessionStatus]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const visibleNotifications = useMemo(() => {
    if (alertFilter === "unread") {
      return notifications.filter((n) => !n.read);
    }
    return notifications;
  }, [notifications, alertFilter]);

  const deadlineSummary = useMemo(() => {
    let overdue = 0;
    let dueSoon = 0;
    for (const t of tasks) {
      const cd = formatCountdown(t.deadline);
      if (!cd) continue;
      if (cd.isOverdue) overdue += 1;
      else if (cd.isSoon) dueSoon += 1;
    }
    return { overdue, dueSoon };
  }, [tasks]);

  async function handleMarkRead(notificationId) {
    setError("");
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to mark notification as read");
        return;
      }
      setNotifications((prev) =>
        prev.map((n) =>
          n._id === notificationId ? { ...n, read: true } : n
        )
      );
    } catch {
      setError("Failed to mark notification as read");
    }
  }

  async function handleMarkAllRead() {
    setError("");
    setMarkingAll(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to mark all notifications as read");
        return;
      }
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      setError("Failed to mark all notifications as read");
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div
      style={{ width: "100%", maxWidth: "none", minHeight: "100vh" }}
      className="app-full-shell bg-[#090D16] text-slate-100"
    >
      <header
        style={{ width: "100%", maxWidth: "none" }}
        className="app-full-shell border-b border-slate-800/90 bg-[#0F1624]/80 backdrop-blur"
      >
        <div
          style={{
            width: "100%",
            maxWidth: "none",
            padding: "16px 24px",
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
              className="text-sm text-slate-300 transition hover:text-white"
            >
              Audit Log
            </Link>
          </div>
          <NotificationPanel />
        </div>
      </header>

      <main
        style={{
          width: "100%",
          maxWidth: "none",
          padding: "24px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
          }}
        >
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Tasks, Time Limits & Alerts
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {tasks.length} active task{tasks.length === 1 ? "" : "s"} assigned
              to you • {unreadCount} unread alert
              {unreadCount === 1 ? "" : "s"}
            </p>
          </div>

          <button
            type="button"
            onClick={loadData}
            className="rounded-xl border border-slate-700/90 bg-[#0F1624] px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-500 hover:text-white"
          >
            Refresh
          </button>
        </div>

        {/* Full-Width Summary Strip */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "16px",
            marginTop: "24px",
            marginBottom: "24px",
            width: "100%",
          }}
        >
          <div
            style={{
              flex: "1 1 200px",
              border: "1px solid #1e293b",
              background: "rgba(15, 23, 42, 0.85)",
              borderRadius: "16px",
              padding: "16px 20px",
            }}
          >
            <span className="text-xs text-slate-400">My Active Tasks</span>
            <p className="mt-1 text-2xl font-bold text-white">{tasks.length}</p>
          </div>

          <div
            style={{
              flex: "1 1 200px",
              border: "1px solid rgba(244, 63, 94, 0.25)",
              background: "rgba(244, 63, 94, 0.06)",
              borderRadius: "16px",
              padding: "16px 20px",
            }}
          >
            <span className="text-xs text-rose-300/85">Overdue</span>
            <p className="mt-1 text-2xl font-bold text-rose-300">
              {deadlineSummary.overdue}
            </p>
          </div>

          <div
            style={{
              flex: "1 1 200px",
              border: "1px solid rgba(245, 158, 11, 0.25)",
              background: "rgba(245, 158, 11, 0.06)",
              borderRadius: "16px",
              padding: "16px 20px",
            }}
          >
            <span className="text-xs text-amber-300/85">Due Soon (48h)</span>
            <p className="mt-1 text-2xl font-bold text-amber-300">
              {deadlineSummary.dueSoon}
            </p>
          </div>

          <div
            style={{
              flex: "1 1 200px",
              border: "1px solid rgba(99, 102, 241, 0.25)",
              background: "rgba(99, 102, 241, 0.06)",
              borderRadius: "16px",
              padding: "16px 20px",
            }}
          >
            <span className="text-xs text-emerald-300/85">Unread Alerts</span>
            <p className="mt-1 text-2xl font-bold text-emerald-300">
              {unreadCount}
            </p>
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
          <p className="mt-8 text-sm text-slate-400">
            Loading deadlines and notifications...
          </p>
        ) : (
          /* Side-by-Side on Wide Screens, Stacked on Narrow Screens */
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "24px",
              alignItems: "flex-start",
              width: "100%",
            }}
          >
            <section
              style={{
                flex: "1 1 500px",
                minWidth: 0,
                border: "1px solid #1e293b",
                background: "rgba(15, 23, 42, 0.8)",
                borderRadius: "16px",
                padding: "20px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  marginBottom: "16px",
                }}
              >
                <div>
                  <h2 className="text-base font-semibold text-white">
                    My Assigned Tasks & Deadlines
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Time remaining and target deadlines across your projects
                  </p>
                </div>
                <span className="rounded-full border border-slate-700 bg-slate-800/90 px-3 py-1 text-xs font-semibold text-slate-200">
                  {tasks.length}
                </span>
              </div>

              {tasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                  No active tasks assigned to you right now.
                </div>
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "14px",
                  }}
                >
                  {tasks.map((task) => {
                    const cd = formatCountdown(task.deadline);
                    return (
                      <div
                        key={task.taskId || `${task.projectId}-${task.title}`}
                        style={{ padding: "16px", borderRadius: "12px" }}
                        className="border border-slate-800/90 bg-[#090D16]/90 text-xs transition hover:border-slate-700"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold text-white">
                                {task.title}
                              </h3>
                              <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                                {task.projectTitle}
                              </span>
                              <span className="rounded-md border border-slate-700/80 bg-[#0F1624] px-2 py-0.5 text-[11px] text-slate-300">
                                {task.status}
                              </span>
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${getPriorityPill(
                                  task.priority
                                )}`}
                              >
                                {task.priority || "Medium"}
                              </span>
                            </div>
                          </div>

                          {cd && (
                            <span
                              className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                                cd.isOverdue
                                  ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                                  : cd.isSoon
                                  ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                                  : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                              }`}
                            >
                              {cd.text}
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-[11px]">
                          <span className="text-slate-400">
                            Deadline:{" "}
                            <strong className="font-medium text-slate-200">
                              {formatExactDeadline(task.deadline)}
                            </strong>
                          </span>
                          <Link
                            href={`/dashboard/projects/${task.projectId}`}
                            className="font-medium text-emerald-300 transition hover:text-emerald-200 hover:underline"
                          >
                            Open Board →
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section
              style={{
                flex: "1 1 500px",
                minWidth: 0,
                border: "1px solid #1e293b",
                background: "rgba(15, 23, 42, 0.8)",
                borderRadius: "16px",
                padding: "20px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  marginBottom: "16px",
                }}
              >
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Alerts & Notifications
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Assignments, deadline reminders, and updates
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setAlertFilter("all")}
                    className={`rounded-xl border px-3 py-1.5 font-medium transition ${
                      alertFilter === "all"
                        ? "border-emerald-500 bg-emerald-600 text-white"
                        : "border-slate-700 bg-[#090D16] text-slate-300 hover:text-white"
                    }`}
                  >
                    All ({notifications.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlertFilter("unread")}
                    className={`rounded-xl border px-3 py-1.5 font-medium transition ${
                      alertFilter === "unread"
                        ? "border-emerald-500 bg-emerald-600 text-white"
                        : "border-slate-700 bg-[#090D16] text-slate-300 hover:text-white"
                    }`}
                  >
                    Unread ({unreadCount})
                  </button>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      disabled={markingAll}
                      onClick={handleMarkAllRead}
                      className="rounded-xl border border-slate-700 bg-[#090D16] px-3 py-1.5 font-medium text-emerald-300 transition hover:text-white disabled:opacity-50"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
              </div>

              {visibleNotifications.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                  No {alertFilter === "unread" ? "unread " : ""}alerts right now.
                </div>
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "14px",
                  }}
                >
                  {visibleNotifications.map((item) => (
                    <div
                      key={item._id}
                      style={{ padding: "16px", borderRadius: "12px" }}
                      className={`border text-xs transition ${
                        item.read
                          ? "border-slate-800/90 bg-[#090D16]/85 text-slate-300 hover:border-slate-700"
                          : "border-emerald-500/40 bg-emerald-500/10 text-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-medium leading-snug text-white">
                          {item.message}
                        </p>
                        {!item.read && (
                          <button
                            type="button"
                            onClick={() => handleMarkRead(item._id)}
                            className="shrink-0 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-medium text-emerald-200 transition hover:bg-emerald-600 hover:text-white"
                          >
                            Mark read
                          </button>
                        )}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                        <div className="flex items-center gap-2">
                          {item.projectTitle && (
                            <span className="rounded-md bg-[#0F1624] px-2 py-0.5 font-medium text-emerald-300">
                              {item.projectTitle}
                            </span>
                          )}
                          <span>
                            {item.createdAt
                              ? new Date(item.createdAt).toLocaleString([], {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : ""}
                          </span>
                        </div>

                        {item.projectId && (
                          <Link
                            href={`/dashboard/projects/${item.projectId}`}
                            className="font-medium text-emerald-300 transition hover:text-emerald-200 hover:underline"
                          >
                            View project →
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}