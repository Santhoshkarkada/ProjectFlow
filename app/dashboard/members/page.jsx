"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import NotificationPanel from "@/components/NotificationPanel";

function getRoleBadgeStyle(role) {
  switch (role) {
    case "owner":
      return "border-amber-500/40 bg-amber-500/15 text-amber-300";
    case "co-owner":
      return "border-purple-500/40 bg-purple-500/15 text-purple-300";
    case "admin":
      return "border-indigo-500/40 bg-indigo-500/15 text-indigo-300";
    default:
      return "border-slate-700 bg-slate-800/80 text-slate-300";
  }
}

function formatDeadline(deadline) {
  if (!deadline) return "No deadline";
  const d = new Date(deadline);
  if (Number.isNaN(d.getTime())) return "No deadline";
  return d.toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isTaskOverdue(task) {
  if (!task?.deadline) return false;
  const ts = new Date(task.deadline).getTime();
  return !Number.isNaN(ts) && ts < Date.now();
}

export default function GlobalMembersWorkloadPage() {
  const [people, setPeople] = useState([]);
  const [assignableProjects, setAssignableProjects] = useState([]);
  const [projectCount, setProjectCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [tab, setTab] = useState("all"); // all | working | free
  const [search, setSearch] = useState("");

  // Pending task assignment state
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [assigneeEmail, setAssigneeEmail] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskStatus, setTaskStatus] = useState("To Do");
  const [taskPriority, setTaskPriority] = useState("Medium");
  const [taskDeadline, setTaskDeadline] = useState("");
  const [savingTask, setSavingTask] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/members", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to load members workload");
      } else {
        const loadedPeople = data.people || [];
        const loadedAssignable = data.assignableProjects || [];
        setPeople(loadedPeople);
        setAssignableProjects(loadedAssignable);
        setProjectCount(data.projectCount || 0);

        if (loadedAssignable.length > 0) {
          setSelectedProjectId((prev) =>
            loadedAssignable.some((p) => p.projectId === prev)
              ? prev
              : loadedAssignable[0].projectId
          );
        }
      }
    } catch {
      setError("Failed to load members workload");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeProject = useMemo(
    () =>
      assignableProjects.find((p) => p.projectId === selectedProjectId) || null,
    [assignableProjects, selectedProjectId]
  );

  useEffect(() => {
    if (!activeProject) return;
    const steps = activeProject.steps || ["To Do", "In Progress", "Done"];
    setTaskStatus((prev) => (steps.includes(prev) ? prev : steps[0]));
  }, [activeProject]);

  const allowedAssignees = useMemo(() => {
    if (!activeProject) return [];
    const roster = activeProject.roster || [];
    if (
      activeProject.actorRole === "owner" ||
      activeProject.actorRole === "co-owner"
    ) {
      return roster;
    }
    if (activeProject.actorRole === "admin") {
      return roster.filter((m) => m.role === "employee");
    }
    return [];
  }, [activeProject]);

  const freePeople = useMemo(() => people.filter((p) => p.isFree), [people]);
  const workingPeople = useMemo(
    () => people.filter((p) => !p.isFree),
    [people]
  );

  const visiblePeople = useMemo(() => {
    const base =
      tab === "free" ? freePeople : tab === "working" ? workingPeople : people;
    const q = search.trim().toLowerCase();
    if (!q) return base;

    return base.filter((person) => {
      const emailMatch = person.email.toLowerCase().includes(q);
      const projMatch = (person.projects || []).some(
        (pr) =>
          pr.projectTitle.toLowerCase().includes(q) ||
          pr.role.toLowerCase().includes(q)
      );
      const taskMatch = (person.activeTasks || []).some(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.projectTitle.toLowerCase().includes(q)
      );
      return emailMatch || projMatch || taskMatch;
    });
  }, [tab, freePeople, workingPeople, people, search]);

  function handleSelectPersonForPendingTask(person) {
    const allowedProj = (person.projects || []).find(
      (pr) => pr.canActorAssignInProject
    );
    if (allowedProj) {
      setSelectedProjectId(allowedProj.projectId);
      setAssigneeEmail(person.email);
      setNotice(
        `Ready to assign pending task to ${person.email} in "${allowedProj.projectTitle}".`
      );
    } else if (assignableProjects.length > 0) {
      setSelectedProjectId(assignableProjects[0].projectId);
      setAssigneeEmail("");
      setNotice(
        `Select an eligible member for "${assignableProjects[0].projectTitle}".`
      );
    }
  }

  async function handleAssignPendingTask(e) {
    e.preventDefault();
    if (!selectedProjectId || !taskTitle.trim()) return;

    setSavingTask(true);
    setError("");
    setNotice("");

    try {
      const res = await fetch(`/api/projects/${selectedProjectId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: taskTitle.trim(),
          description: taskDescription.trim(),
          assignedTo: assigneeEmail.trim(),
          status: taskStatus,
          priority: taskPriority,
          deadline: taskDeadline ? new Date(taskDeadline).toISOString() : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to assign pending task");
      } else {
        setTaskTitle("");
        setTaskDescription("");
        setTaskDeadline("");
        setNotice(
          `Assigned task "${data.task?.title}"${
            assigneeEmail ? ` to ${assigneeEmail}` : ""
          }.`
        );
        await loadData();
      }
    } catch {
      setError("Failed to assign pending task");
    } finally {
      setSavingTask(false);
    }
  }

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
              className="text-sm font-semibold text-indigo-300"
            >
              Members & Workload
            </Link>
          </div>
          <NotificationPanel />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Members, Active Work & Deadlines
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {people.length} total member{people.length === 1 ? "" : "s"} across{" "}
              {projectCount} project{projectCount === 1 ? "" : "s"} •{" "}
              <span className="font-semibold text-amber-300">
                {workingPeople.length} working
              </span>{" "}
              •{" "}
              <span className="font-semibold text-emerald-300">
                {freePeople.length} free for pending tasks
              </span>
            </p>
          </div>
        </div>

        {notice && (
          <p className="mt-4 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-xs text-indigo-200">
            {notice}
          </p>
        )}

        {error && (
          <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </p>
        )}

        {/* Assign Pending Task Form */}
        {assignableProjects.length > 0 && (
          <form
            onSubmit={handleAssignPendingTask}
            className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-4"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">
                Assign Pending Task
              </h2>
              {activeProject && (
                <span className="text-[11px] text-slate-400">
                  Project Role:{" "}
                  <strong className="uppercase text-indigo-300">
                    {activeProject.actorRole}
                  </strong>
                </span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <select
                value={selectedProjectId}
                onChange={(e) => {
                  setSelectedProjectId(e.target.value);
                  setAssigneeEmail("");
                }}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                {assignableProjects.map((p) => (
                  <option key={p.projectId} value={p.projectId}>
                    {p.projectTitle}
                  </option>
                ))}
              </select>

              <select
                value={assigneeEmail}
                onChange={(e) => setAssigneeEmail(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Select member (or leave unassigned)</option>
                {allowedAssignees.map((m) => (
                  <option key={m.email} value={m.email}>
                    {m.email} ({m.role})
                  </option>
                ))}
              </select>

              <input
                type="text"
                required
                placeholder="Pending task title..."
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none lg:col-span-2"
              />

              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="Low">Low Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="High">High Priority</option>
              </select>

              <button
                type="submit"
                disabled={savingTask}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
              >
                {savingTask ? "Assigning..." : "Assign Task"}
              </button>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                placeholder="Notes / details (optional)..."
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none sm:col-span-2"
              />
              <input
                type="datetime-local"
                value={taskDeadline}
                onChange={(e) => setTaskDeadline(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </form>
        )}

        {/* Filter Tabs & Search */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "all", label: `All (${people.length})` },
              { id: "working", label: `Working (${workingPeople.length})` },
              { id: "free", label: `Free / Unassigned (${freePeople.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-xl border px-3 py-1.5 font-medium transition ${
                  tab === item.id
                    ? "border-indigo-500 bg-indigo-600 text-white"
                    : "border-slate-700/80 bg-slate-950 text-slate-300 hover:border-slate-600 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            placeholder="Search member, task, or project..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {/* Members List with Active Work & Deadlines */}
        {loading ? (
          <p className="mt-6 text-sm text-slate-400">
            Loading member workload...
          </p>
        ) : visiblePeople.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-center text-sm text-slate-400">
            No matching members found.
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {visiblePeople.map((person) => {
              const canAssignInAnyProject = (person.projects || []).some(
                (pr) => pr.canActorAssignInProject
              );

              return (
                <div
                  key={person.email}
                  className="rounded-2xl border border-slate-800 bg-slate-900/85 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-sm font-semibold text-white">
                        {person.email}
                      </h2>
                      {person.isFree ? (
                        <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                          Free (No Active Task)
                        </span>
                      ) : (
                        <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                          Working ({person.activeTasksCount} active)
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(person.projects || []).map((pr) => (
                        <Link
                          key={`${person.email}-${pr.projectId}`}
                          href={`/dashboard/projects/${pr.projectId}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-200 hover:border-indigo-500/50"
                        >
                          <span>{pr.projectTitle}</span>
                          <span
                            className={`rounded border px-1.5 py-0.2 text-[9px] font-semibold uppercase ${getRoleBadgeStyle(
                              pr.role
                            )}`}
                          >
                            {pr.role}
                          </span>
                        </Link>
                      ))}

                      {canAssignInAnyProject && (
                        <button
                          type="button"
                          onClick={() => handleSelectPersonForPendingTask(person)}
                          className="rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-200 transition hover:bg-indigo-600 hover:text-white"
                        >
                          {person.isFree ? "Assign Pending Task" : "Assign Task"}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Active Work & Deadlines */}
                  <div className="mt-3 border-t border-slate-800 pt-3">
                    {person.activeTasks && person.activeTasks.length > 0 ? (
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {person.activeTasks.map((t) => {
                          const overdue = isTaskOverdue(t);
                          return (
                            <div
                              key={t.taskId}
                              className="rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-2 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-medium text-white">
                                  {t.title}
                                </span>
                                <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                                  {t.status}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] text-indigo-300">
                                Project: {t.projectTitle}
                              </p>
                              <p
                                className={`mt-1 text-[11px] font-medium ${
                                  overdue ? "text-rose-300" : "text-amber-300"
                                }`}
                              >
                                {overdue ? "Overdue: " : "Deadline: "}
                                {formatDeadline(t.deadline)}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-emerald-300/90">
                        No active tasks assigned — ready for a pending task.
                      </p>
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