"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import NotificationPanel from "@/components/NotificationPanel";

function isCompletedStage(stageName) {
  return /^(done|completed|complete|closed|finished)$/i.test(
    String(stageName || "").trim()
  );
}

export default function DashboardOverviewPage() {
  const { data: session, status: sessionStatus } = useSession();
  const currentUserEmail = (session?.user?.email || "").toLowerCase().trim();

  const [projects, setProjects] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [myTasks, setMyTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboardData = useCallback(async () => {
    if (sessionStatus === "loading") return;

    setLoading(true);
    setError("");
    try {
      const [projectsRes, notifRes, membersRes] = await Promise.all([
        fetch("/api/projects", { cache: "no-store" }),
        fetch("/api/notifications", { cache: "no-store" }),
        fetch("/api/members", { cache: "no-store" }),
      ]);

      if (projectsRes.ok) {
        const projData = await projectsRes.json();
        const list = Array.isArray(projData)
          ? projData
          : projData.projects || projData.data || [];
        setProjects(Array.isArray(list) ? list : []);
      } else {
        const errData = await projectsRes.json().catch(() => ({}));
        setError(
          errData?.message || `Failed to load projects (HTTP ${projectsRes.status})`
        );
      }

      if (notifRes.ok) {
        const notifData = await notifRes.json();
        const list = Array.isArray(notifData)
          ? notifData
          : notifData.notifications || notifData.data || [];
        setNotifications(
          (Array.isArray(list) ? list : []).map((n, i) => ({
            ...n,
            _id: n._id || n.id || `notif-${i}`,
            read: Boolean(n.read ?? n.isRead ?? false),
          }))
        );
      }

      if (membersRes.ok) {
        const membersData = await membersRes.json();
        const people = Array.isArray(membersData)
          ? membersData
          : membersData.people || membersData.members || membersData.users || [];
        const me = (Array.isArray(people) ? people : []).find(
          (p) => (p.email || "").toLowerCase().trim() === currentUserEmail
        );
        const activeList = Array.isArray(me?.activeTasks)
          ? me.activeTasks
          : Array.isArray(me?.tasks)
          ? me.tasks
          : [];
        setMyTasks(activeList.filter((t) => !isCompletedStage(t.status)));
      }
    } catch {
      setError("Failed to load dashboard overview");
    } finally {
      setLoading(false);
    }
  }, [currentUserEmail, sessionStatus]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const overdueCount = useMemo(() => {
    const now = Date.now();
    return myTasks.filter((t) => {
      if (!t?.deadline) return false;
      const ts = new Date(t.deadline).getTime();
      return !Number.isNaN(ts) && ts < now;
    }).length;
  }, [myTasks]);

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
          }}
        >
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Workspace Overview
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {projects.length} project{projects.length === 1 ? "" : "s"} •{" "}
              {myTasks.length} active task{myTasks.length === 1 ? "" : "s"} •{" "}
              {unreadCount} unread alert{unreadCount === 1 ? "" : "s"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={loadDashboardData}
              className="rounded-xl border border-slate-700/90 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-indigo-500 hover:text-white"
            >
              Refresh
            </button>
            <Link
              href="/dashboard/projects"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              All Projects →
            </Link>
          </div>
        </div>

        {/* Full-Width Responsive KPI Row */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "16px",
            marginTop: "24px",
            marginBottom: "24px",
            width: "100%",
          }}
        >
          <div
            style={{
              border: "1px solid #1e293b",
              background: "rgba(15, 23, 42, 0.85)",
              borderRadius: "16px",
              padding: "18px 22px",
            }}
          >
            <span className="text-xs text-slate-400">Total Projects</span>
            <p className="mt-1 text-2xl font-bold text-white">
              {projects.length}
            </p>
          </div>

          <div
            style={{
              border: "1px solid rgba(99, 102, 241, 0.25)",
              background: "rgba(99, 102, 241, 0.06)",
              borderRadius: "16px",
              padding: "18px 22px",
            }}
          >
            <span className="text-xs text-indigo-300/85">My Active Tasks</span>
            <p className="mt-1 text-2xl font-bold text-indigo-300">
              {myTasks.length}
            </p>
          </div>

          <div
            style={{
              border: "1px solid rgba(244, 63, 94, 0.25)",
              background: "rgba(244, 63, 94, 0.06)",
              borderRadius: "16px",
              padding: "18px 22px",
            }}
          >
            <span className="text-xs text-rose-300/85">Overdue Tasks</span>
            <p className="mt-1 text-2xl font-bold text-rose-300">
              {overdueCount}
            </p>
          </div>

          <div
            style={{
              border: "1px solid rgba(245, 158, 11, 0.25)",
              background: "rgba(245, 158, 11, 0.06)",
              borderRadius: "16px",
              padding: "18px 22px",
            }}
          >
            <span className="text-xs text-amber-300/85">Unread Alerts</span>
            <p className="mt-1 text-2xl font-bold text-amber-300">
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
            Loading workspace data...
          </p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(min(100%, 480px), 1fr))",
              gap: "24px",
              alignItems: "start",
              width: "100%",
            }}
          >
            {/* Projects Panel */}
            <section
              style={{
                border: "1px solid #1e293b",
                background: "rgba(15, 23, 42, 0.8)",
                borderRadius: "16px",
                padding: "20px",
                width: "100%",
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
                    Active Projects
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Jump straight into any project board
                  </p>
                </div>
                <Link
                  href="/dashboard/projects"
                  className="text-xs font-medium text-indigo-300 hover:text-indigo-200 hover:underline"
                >
                  Manage all →
                </Link>
              </div>

              {projects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                  No projects found yet.
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(260px, 1fr))",
                    gap: "14px",
                    width: "100%",
                  }}
                >
                  {projects.map((project, idx) => {
                    const pid = project._id || project.id || `proj-${idx}`;
                    return (
                      <div
                        key={pid}
                        style={{ padding: "16px", borderRadius: "12px" }}
                        className="flex flex-col justify-between border border-slate-800/90 bg-slate-950/90 text-xs transition hover:border-slate-700"
                      >
                        <div>
                          <h3 className="text-sm font-semibold text-white">
                            {project.title || project.name || "Untitled Project"}
                          </h3>
                          {project.description && (
                            <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                              {project.description}
                            </p>
                          )}
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                          <Link
                            href={`/dashboard/projects/${pid}`}
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-indigo-500"
                          >
                            Open Board
                          </Link>
                          <Link
                            href="/dashboard/members"
                            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-[11px] font-medium text-slate-300 transition hover:text-white"
                          >
                            Members
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Quick Deadlines & Alerts Panel */}
            <section
              style={{
                border: "1px solid #1e293b",
                background: "rgba(15, 23, 42, 0.8)",
                borderRadius: "16px",
                padding: "20px",
                width: "100%",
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
                    Recent Deadlines & Alerts
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Latest updates and active task assignments
                  </p>
                </div>
                <Link
                  href="/dashboard/notifications"
                  className="text-xs font-medium text-indigo-300 hover:text-indigo-200 hover:underline"
                >
                  Full view →
                </Link>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                {myTasks.slice(0, 3).map((task, idx) => (
                  <div
                    key={task.taskId || `task-${idx}`}
                    style={{ padding: "14px", borderRadius: "12px" }}
                    className="flex flex-wrap items-center justify-between gap-2 border border-slate-800/90 bg-slate-950/90 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">{task.title}</p>
                      <span className="text-[11px] text-slate-400">
                        {task.projectTitle} • {task.status}
                      </span>
                    </div>
                    {task.projectId && (
                      <Link
                        href={`/dashboard/projects/${task.projectId}`}
                        className="text-[11px] font-medium text-indigo-300 hover:underline"
                      >
                        Open Board →
                      </Link>
                    )}
                  </div>
                ))}

                {notifications.slice(0, 4).map((item) => (
                  <div
                    key={item._id}
                    style={{ padding: "14px", borderRadius: "12px" }}
                    className="border border-slate-800/90 bg-slate-950/85 text-xs"
                  >
                    <p className="font-medium text-white">{item.message}</p>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span>{item.projectTitle || "Workspace"}</span>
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
                  </div>
                ))}

                {myTasks.length === 0 && notifications.length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                    No active tasks or alerts right now.
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}