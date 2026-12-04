"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import NotificationPanel from "@/components/NotificationPanel";

const ROLE_FILTERS = [
  { key: "ALL", label: "All Roles" },
  { key: "OWNER", label: "Owner" },
  { key: "CO_OWNER", label: "Co-Owner" },
  { key: "ADMIN", label: "Admin" },
  { key: "EMPLOYEE", label: "Employee" },
];

const ROLE_OPTIONS = [
  { value: "employee", label: "employee" },
  { value: "admin", label: "admin" },
  { value: "co-owner", label: "co-owner" },
];

function normalizeEmail(val) {
  return String(val || "").toLowerCase().trim();
}

function normalizeRoleKey(val) {
  const k = String(val || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (k === "COOWNER") return "CO_OWNER";
  if (k === "MEMBER") return "EMPLOYEE";
  return k || "EMPLOYEE";
}

function formatDueDate(dateVal) {
  if (!dateVal) return null;
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isTaskCompleted(status) {
  return /^(done|completed|complete|closed|finished)$/i.test(
    String(status || "").trim()
  );
}

export default function ProjectMembersPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = String(params?.id || params?.projectId || "").trim();

  const [projectTitle, setProjectTitle] = useState("Project");
  const [currentUserEmail, setCurrentUserEmail] = useState("");
  const [currentUserRole, setCurrentUserRole] = useState("MEMBER");
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Add or Set Member Role form
  const [emailInput, setEmailInput] = useState("");
  const [roleInput, setRoleInput] = useState("employee");
  const [savingMember, setSavingMember] = useState(false);

  // Filters & search
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [updatingEmail, setUpdatingEmail] = useState("");

  const loadData = useCallback(async () => {
    if (!projectId) {
      setError("Missing project ID");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [projRes, membersRes, tasksRes, sessionRes] = await Promise.all([
        fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
          cache: "no-store",
        }),
        fetch(`/api/projects/${encodeURIComponent(projectId)}/members`, {
          cache: "no-store",
        }),
        fetch(`/api/projects/${encodeURIComponent(projectId)}/tasks`, {
          cache: "no-store",
        }),
        fetch("/api/auth/session", { cache: "no-store" }),
      ]);

      const projData = await projRes.json().catch(() => ({}));
      const membersData = await membersRes.json().catch(() => ({}));
      const tasksData = await tasksRes.json().catch(() => ({}));
      const sessionData = await sessionRes.json().catch(() => ({}));

      if (!projRes.ok && !membersRes.ok) {
        setError(
          membersData?.message ||
            projData?.message ||
            "Failed to load project members"
        );
        setLoading(false);
        return;
      }

      const loadedProject = projData?.project || projData || {};
      const title =
        membersData?.projectTitle ||
        loadedProject?.title ||
        loadedProject?.name ||
        "Project";
      setProjectTitle(title);

      const email = normalizeEmail(sessionData?.user?.email);
      setCurrentUserEmail(email);

      const loadedMembers = Array.isArray(membersData?.members)
        ? membersData.members
        : [];
      const loadedTasks = Array.isArray(tasksData?.tasks)
        ? tasksData.tasks
        : Array.isArray(tasksData)
        ? tasksData
        : [];

      setMembers(loadedMembers);
      setTasks(loadedTasks);

      const me = loadedMembers.find((m) => normalizeEmail(m?.email) === email);
      const ownerEmail = normalizeEmail(
        loadedProject?.ownerEmail || loadedProject?.createdBy
      );
      setCurrentUserRole(
        me?.role || (email && email === ownerEmail ? "OWNER" : "MEMBER")
      );
    } catch {
      setError("Failed to load project members and assignments");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Attach tasks assigned to each member within this project
  const enrichedMembers = useMemo(() => {
    const tasksByAssignee = new Map();

    for (const t of tasks || []) {
      const tPid = String(t?.projectId || "").trim();
      if (projectId && tPid && tPid !== projectId) continue;

      const assignee = normalizeEmail(
        t?.assigneeEmail || t?.assignee || t?.assignedTo || t?.memberEmail
      );
      if (!assignee) continue;

      if (!tasksByAssignee.has(assignee)) {
        tasksByAssignee.set(assignee, []);
      }
      tasksByAssignee.get(assignee).push({
        _id: String(t?._id || t?.id || ""),
        title: t?.title || t?.name || "Untitled Task",
        status: t?.status || t?.stage || "Phase 1: Planning",
        priority: t?.priority || "Medium",
        deadline: t?.deadline || t?.dueDate || null,
      });
    }

    return (members || []).map((m) => {
      const email = normalizeEmail(m?.email);
      const apiTasks = Array.isArray(m?.assignedTasks) ? m.assignedTasks : null;
      const mergedTasks =
        apiTasks && apiTasks.length > 0
          ? apiTasks
          : tasksByAssignee.get(email) || [];

      return {
        ...m,
        email,
        roleKey: normalizeRoleKey(m?.role),
        assignedTasks: mergedTasks,
      };
    });
  }, [members, tasks, projectId]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedMembers.filter((m) => {
      if (roleFilter !== "ALL" && m.roleKey !== roleFilter) {
        return false;
      }
      if (q) {
        const hay = `${m.name || ""} ${m.email || ""} ${m.role || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedMembers, roleFilter, searchQuery]);

  async function saveMemberRole(targetEmail, nextRole) {
    const cleanEmail = normalizeEmail(targetEmail);
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setFeedback("Please enter a valid email address.");
      return;
    }

    setUpdatingEmail(cleanEmail);
    setFeedback("");

    try {
      const res = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}/members`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: cleanEmail,
            role: nextRole,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback(data?.message || "Failed to update member");
      } else {
        setFeedback(`Saved ${cleanEmail} as ${nextRole}.`);
        await loadData();
      }
    } catch {
      setFeedback("Failed to update member");
    } finally {
      setUpdatingEmail("");
    }
  }

  async function handleAddOrSetMember(e) {
    e.preventDefault();
    if (!emailInput.trim()) return;
    setSavingMember(true);
    await saveMemberRole(emailInput.trim(), roleInput);
    setEmailInput("");
    setSavingMember(false);
  }

  function handleAssignTaskToMember(memberEmail) {
    const query = memberEmail
      ? `?assignee=${encodeURIComponent(normalizeEmail(memberEmail))}&openAssign=1`
      : "?openAssign=1";
    router.push(`/dashboard/projects/${encodeURIComponent(projectId)}${query}`);
  }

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
              All Members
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
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-white">
                {projectTitle} — Members
              </h1>
              <span className="rounded-md border border-amber-500/30 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold uppercase text-amber-300">
                YOUR ROLE: {currentUserRole}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {members.length} {members.length === 1 ? "member" : "members"} in
              this project
            </p>
          </div>

          <Link
            href={`/dashboard/projects/${encodeURIComponent(projectId)}`}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
          >
            ← Back to Board
          </Link>
        </div>

        {/* Add or Set Member Role */}
        <form
          onSubmit={handleAddOrSetMember}
          className="mt-6 rounded-2xl border border-slate-800 bg-[#0F1624]/75 p-5"
        >
          <h2 className="text-sm font-bold text-white">Add or Set Member Role</h2>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="email"
              required
              placeholder="teammate@example.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="flex-1 rounded-xl border border-slate-700 bg-[#090D16] px-3.5 py-2.5 text-xs text-white outline-none focus:border-emerald-500"
            />
            <select
              value={roleInput}
              onChange={(e) => setRoleInput(e.target.value)}
              className="rounded-xl border border-slate-700 bg-[#090D16] px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-emerald-500"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={savingMember}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-60"
            >
              {savingMember ? "Saving..." : "Save Member"}
            </button>
          </div>
          {feedback && (
            <p className="mt-2.5 text-xs text-emerald-300">{feedback}</p>
          )}
        </form>

        {/* Role Filter & Search */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0F1624]/60 p-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {ROLE_FILTERS.map((rf) => (
              <button
                key={rf.key}
                type="button"
                onClick={() => setRoleFilter(rf.key)}
                className={`rounded-xl px-3.5 py-1.5 font-medium transition ${
                  roleFilter === rf.key
                    ? "bg-emerald-600 text-white"
                    : "border border-slate-700 bg-[#090D16] text-slate-300 hover:text-white"
                }`}
              >
                {rf.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            placeholder="Search member email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-[#090D16] px-3.5 py-2 text-xs text-white outline-none focus:border-emerald-500 sm:w-64"
          />
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </p>
        )}

        {/* Member Cards with Assigned Tasks & Due Dates */}
        {loading ? (
          <p className="mt-8 text-sm text-slate-400">
            Loading members and assigned tasks...
          </p>
        ) : filteredMembers.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-800 bg-[#0F1624]/50 p-8 text-center text-xs text-slate-400">
            No matching members in this project.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {filteredMembers.map((person, idx) => {
              const isOwner = person.roleKey === "OWNER";
              const isYou =
                currentUserEmail && person.email === currentUserEmail;
              const assignedTasks = Array.isArray(person.assignedTasks)
                ? person.assignedTasks
                : [];
              const now = Date.now();

              return (
                <div
                  key={person.email || `m-${idx}`}
                  className="rounded-2xl border border-slate-800 bg-[#0F1624]/75 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-sm font-semibold text-white">
                        {person.email}
                      </span>
                      {isYou && (
                        <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          You
                        </span>
                      )}
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          isOwner
                            ? "border border-amber-500/30 bg-amber-500/15 text-amber-300"
                            : "border border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                        }`}
                      >
                        {person.role || "MEMBER"}
                      </span>
                      <span className="rounded-full border border-slate-700 bg-[#090D16] px-2.5 py-0.5 text-[11px] text-slate-300">
                        {assignedTasks.length}{" "}
                        {assignedTasks.length === 1 ? "task" : "tasks"}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      {!isOwner && (
                        <select
                          disabled={updatingEmail === person.email}
                          value={
                            person.roleKey === "CO_OWNER"
                              ? "co-owner"
                              : person.roleKey === "ADMIN"
                              ? "admin"
                              : "employee"
                          }
                          onChange={(e) =>
                            saveMemberRole(person.email, e.target.value)
                          }
                          className="rounded-xl border border-slate-700 bg-[#090D16] px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-emerald-500"
                        >
                          {ROLE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      )}

                      <button
                        type="button"
                        onClick={() => handleAssignTaskToMember(person.email)}
                        className="rounded-xl border border-slate-700 bg-[#090D16] px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500 hover:text-white"
                      >
                        Assign Task
                      </button>
                    </div>
                  </div>

                  {/* Assigned Tasks & Due Dates in This Project */}
                  <div className="mt-3.5 border-t border-slate-800/80 pt-3">
                    {assignedTasks.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No tasks assigned in this project
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                        {assignedTasks.map((t, tIdx) => {
                          const dueFormatted = formatDueDate(t.deadline);
                          const dueMs = t.deadline
                            ? new Date(t.deadline).getTime()
                            : NaN;
                          const isOverdue =
                            !isTaskCompleted(t.status) &&
                            !Number.isNaN(dueMs) &&
                            dueMs < now;

                          return (
                            <div
                              key={t._id || t.id || `mt-${tIdx}`}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#090D16]/80 px-3.5 py-2.5 text-xs"
                            >
                              <div>
                                <p className="font-semibold text-white">
                                  {t.title}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">
                                  {t.status} • {t.priority || "Medium"}
                                </p>
                              </div>

                              <span
                                className={`rounded-md px-2 py-1 text-[11px] font-medium ${
                                  isOverdue
                                    ? "border border-rose-500/30 bg-rose-500/15 text-rose-300"
                                    : dueFormatted
                                    ? "border border-amber-500/30 bg-amber-500/10 text-amber-300"
                                    : "border border-slate-800 bg-[#0F1624] text-slate-400"
                                }`}
                              >
                                {dueFormatted
                                  ? `Due: ${dueFormatted}`
                                  : "No due date"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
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