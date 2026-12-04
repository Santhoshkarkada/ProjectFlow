"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import NotificationPanel from "@/components/NotificationPanel";
import { PROJECT_TEMPLATES, getTemplateById } from "@/lib/projectTemplates";

function isCompletedStage(stageName) {
  return /^(done|completed|complete|closed|finished)$/i.test(
    String(stageName || "").trim()
  );
}

function getDeadlineBadge(deadline) {
  if (!deadline) return null;
  const ts = new Date(deadline).getTime();
  if (Number.isNaN(ts)) return null;

  const diffHours = (ts - Date.now()) / (1000 * 60 * 60);
  if (diffHours < 0) {
    return {
      label: "Overdue",
      className: "border-rose-500/40 bg-rose-500/15 text-rose-300",
    };
  }
  if (diffHours <= 48) {
    return {
      label: "Due Soon",
      className: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    };
  }
  return {
    label: new Date(ts).toLocaleDateString([], {
      day: "numeric",
      month: "short",
    }),
    className: "border-slate-700 bg-[#0F1624] text-slate-300",
  };
}

export default function DashboardOverviewPage() {
  const router = useRouter();
  const { data: session, status: sessionStatus } = useSession();
  const currentUserEmail = (session?.user?.email || "").toLowerCase().trim();

  const [projects, setProjects] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [membersWorkload, setMembersWorkload] = useState([]);
  const [myTasks, setMyTasks] = useState([]);
  const [completingTaskId, setCompletingTaskId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Quick Create Project Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("default");
  const [customPhasesInput, setCustomPhasesInput] = useState(
    "Phase 1: Planning, Phase 2: Execution, Phase 3: Review"
  );
  const [creatingProject, setCreatingProject] = useState(false);
  const [createError, setCreateError] = useState("");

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
          errData?.message ||
            `Failed to load projects (HTTP ${projectsRes.status})`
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
          : membersData.people ||
            membersData.members ||
            membersData.users ||
            [];

        const normalizedPeople = Array.isArray(people) ? people : [];

        // Build cross-project workload list
        const workloadList = normalizedPeople
          .map((person) => {
            const tasksList = Array.isArray(person?.activeTasks)
              ? person.activeTasks
              : Array.isArray(person?.tasks)
              ? person.tasks.filter((t) => !isCompletedStage(t.status))
              : [];
            return {
              email: person.email || "",
              name: person.name || (person.email || "").split("@")[0],
              activeCount: tasksList.length,
            };
          })
          .sort((a, b) => b.activeCount - a.activeCount);

        setMembersWorkload(workloadList);

        const me = normalizedPeople.find(
          (p) => (p.email || "").toLowerCase().trim() === currentUserEmail
        );
        const activeList = Array.isArray(me?.activeTasks)
          ? me.activeTasks
          : Array.isArray(me?.tasks)
          ? me.tasks
          : [];

        const filteredSorted = activeList
          .filter((t) => !isCompletedStage(t.status))
          .sort((a, b) => {
            const aTime = a?.deadline
              ? new Date(a.deadline).getTime()
              : Number.MAX_SAFE_INTEGER;
            const bTime = b?.deadline
              ? new Date(b.deadline).getTime()
              : Number.MAX_SAFE_INTEGER;
            return aTime - bTime;
          });

        setMyTasks(filteredSorted);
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

  // Auto-sync when user returns to browser tab
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === "visible") {
        loadDashboardData();
      }
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, [loadDashboardData]);

  async function handleQuickCompleteTask(task) {
    const projectId = task.projectId;
    const taskId = task.taskId || task._id || task.id;
    if (!projectId || !taskId) return;

    setCompletingTaskId(String(taskId));
    try {
      const res = await fetch(`/api/projects/${projectId}/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "Completed",
          completed: true,
        }),
      });

      if (res.ok) {
        setMyTasks((prev) =>
          prev.filter((t) => String(t.taskId || t._id || t.id) !== String(taskId))
        );
      }
    } finally {
      setCompletingTaskId("");
    }
  }

  function handleTemplateChange(templateId) {
    setSelectedTemplateId(templateId);
    const tpl = getTemplateById(templateId);
    setCustomPhasesInput(tpl.phases.join(", "));
  }

  async function handleCreateProject(e) {
    e.preventDefault();
    setCreateError("");
    setCreatingProject(true);

    const parsedPhases = customPhasesInput
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);

    const tpl = getTemplateById(selectedTemplateId);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          name: newTitle.trim(),
          description: newDescription.trim(),
          phases: parsedPhases.length > 0 ? parsedPhases : tpl.phases,
          templateId: selectedTemplateId,
          starterTasks: tpl.starterTasks,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateError(data?.message || "Could not create project.");
        return;
      }

      const created = data?.project || data;
      const newId = created?._id || created?.id;

      setShowCreateModal(false);
      setNewTitle("");
      setNewDescription("");

      if (newId) {
        router.push(`/dashboard/projects/${newId}`);
      } else {
        loadDashboardData();
      }
    } catch {
      setCreateError("Network error creating project.");
    } finally {
      setCreatingProject(false);
    }
  }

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

  const maxWorkload = useMemo(() => {
    if (membersWorkload.length === 0) return 1;
    return Math.max(1, ...membersWorkload.map((m) => m.activeCount));
  }, [membersWorkload]);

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
            <Link href="/dashboard/settings">Settings</Link>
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
              className="rounded-xl border border-slate-700/90 bg-[#0F1624] px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-500 hover:text-white"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="rounded-xl border border-emerald-500/40 bg-emerald-600/20 px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-600/30"
            >
              + New Project
            </button>
            <Link
              href="/dashboard/projects"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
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
            <span className="text-xs text-emerald-300/85">My Focus Queue</span>
            <p className="mt-1 text-2xl font-bold text-emerald-300">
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
                "repeat(auto-fit, minmax(min(100%, 460px), 1fr))",
              gap: "24px",
              alignItems: "start",
              width: "100%",
            }}
          >
            {/* My Focus Today Panel with One-Click Completion */}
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
                    My Focus Queue
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Your open tasks across all projects, sorted by nearest deadline
                  </p>
                </div>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  {myTasks.length} open
                </span>
              </div>

              {myTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                  All caught up! You have no pending tasks assigned right now.
                </div>
              ) : (
                <div className="space-y-3">
                  {myTasks.slice(0, 6).map((task, idx) => {
                    const tid = task.taskId || task._id || task.id || `t-${idx}`;
                    const deadlineBadge = getDeadlineBadge(task.deadline);
                    const isBusy = completingTaskId === String(tid);

                    return (
                      <div
                        key={tid}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#090D16]/90 p-3.5 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-white">
                              {task.title}
                            </p>
                            {deadlineBadge && (
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${deadlineBadge.className}`}
                              >
                                {deadlineBadge.label}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {task.projectTitle} • {task.status}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleQuickCompleteTask(task)}
                            className="rounded-lg border border-emerald-500/40 bg-emerald-600/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-600/30 disabled:opacity-50"
                          >
                            {isBusy ? "Saving..." : "✓ Done"}
                          </button>
                          {task.projectId && (
                            <Link
                              href={`/dashboard/projects/${task.projectId}`}
                              className="rounded-lg border border-slate-700 bg-[#0F1624] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:text-white"
                            >
                              Board
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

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
                  className="text-xs font-medium text-emerald-300 hover:text-emerald-200 hover:underline"
                >
                  Manage all →
                </Link>
              </div>

              {projects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                  No projects found yet. Click <strong>+ New Project</strong> to
                  start from a template.
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(240px, 1fr))",
                    gap: "14px",
                    width: "100%",
                  }}
                >
                  {projects.map((project, idx) => {
                    const pid = project._id || project.id || `proj-${idx}`;
                    const phaseCount = Array.isArray(project.phases)
                      ? project.phases.length
                      : 3;
                    const memberCount = Array.isArray(project.members)
                      ? project.members.length
                      : 1;

                    return (
                      <div
                        key={pid}
                        style={{ padding: "16px", borderRadius: "12px" }}
                        className="flex flex-col justify-between border border-slate-800/90 bg-[#090D16]/90 text-xs transition hover:border-slate-700"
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
                          <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] text-slate-400">
                            <span className="rounded-md border border-slate-800 bg-[#0F1624] px-2 py-0.5">
                              {phaseCount} phases
                            </span>
                            <span className="rounded-md border border-slate-800 bg-[#0F1624] px-2 py-0.5">
                              {memberCount} member{memberCount === 1 ? "" : "s"}
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                          <Link
                            href={`/dashboard/projects/${pid}`}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-500"
                          >
                            Open Board
                          </Link>
                          <Link
                            href="/dashboard/members"
                            className="rounded-lg border border-slate-700 bg-[#0F1624] px-3 py-1.5 text-[11px] font-medium text-slate-300 transition hover:text-white"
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

            {/* Team Workload Distribution */}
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
                    Team Workload Distribution
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Active tasks per member across workspace projects
                  </p>
                </div>
                <Link
                  href="/dashboard/members"
                  className="text-xs font-medium text-emerald-300 hover:text-emerald-200 hover:underline"
                >
                  Details →
                </Link>
              </div>

              {membersWorkload.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                  No member workload data available yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {membersWorkload.slice(0, 6).map((member) => {
                    const widthPct = Math.round(
                      (member.activeCount / maxWorkload) * 100
                    );
                    return (
                      <div
                        key={member.email}
                        className="rounded-xl border border-slate-800/80 bg-[#090D16]/85 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-slate-200">
                            {member.name}
                          </span>
                          <span className="font-semibold text-emerald-300">
                            {member.activeCount} task
                            {member.activeCount === 1 ? "" : "s"}
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            style={{ width: `${Math.max(widthPct, 6)}%` }}
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-500"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Quick Alerts Panel */}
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
                    Recent Workspace Activity
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Latest updates and deadline notifications
                  </p>
                </div>
                <Link
                  href="/dashboard/notifications"
                  className="text-xs font-medium text-emerald-300 hover:text-emerald-200 hover:underline"
                >
                  Full view →
                </Link>
              </div>

              {notifications.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
                  No recent alerts right now.
                </div>
              ) : (
                <div className="space-y-3">
                  {notifications.slice(0, 5).map((item) => (
                    <div
                      key={item._id}
                      style={{ padding: "14px", borderRadius: "12px" }}
                      className="border border-slate-800/90 bg-[#090D16]/85 text-xs"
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
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Quick Create Project Modal with Templates & Custom Phases */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090D16]/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0F1624] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                Create New Project
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-xs text-slate-400 hover:text-white"
              >
                ✕ Close
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Project Title
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Mobile App v2 Launch"
                  className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#090D16] px-3.5 py-2 text-sm text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Short summary of goals..."
                  className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#090D16] px-3.5 py-2 text-sm text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Workflow Template
                </label>
                <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {PROJECT_TEMPLATES.map((tpl) => {
                    const active = selectedTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleTemplateChange(tpl.id)}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? "border-emerald-500 bg-emerald-500/15 text-white"
                            : "border-slate-800 bg-[#090D16] text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        <p className="text-xs font-semibold">{tpl.name}</p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {tpl.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Board Phases (comma-separated)
                </label>
                <input
                  type="text"
                  required
                  value={customPhasesInput}
                  onChange={(e) => setCustomPhasesInput(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#090D16] px-3.5 py-2 text-xs text-white outline-none focus:border-emerald-500"
                />
              </div>

              {createError && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {createError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingProject}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {creatingProject ? "Creating..." : "Create & Open Board"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}