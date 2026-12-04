"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import NotificationPanel from "@/components/NotificationPanel";
import ProjectExportButtons from "@/components/ProjectExportButtons";
const DEFAULT_PHASES = [
  "Phase 1: Planning",
  "Phase 2: Execution",
  "Phase 3: Review",
];

function isTaskDone(task) {
  const s = String(task?.status || task?.stage || "").trim();
  return (
    /^(done|completed|complete|closed|finished)$/i.test(s) ||
    Boolean(task?.completed)
  );
}

function resolveProjectId(params) {
  const fromParams =
    params?.projectId || params?.id || params?.slug || params?.project;
  if (fromParams && String(fromParams).trim()) {
    return Array.isArray(fromParams)
      ? String(fromParams[0]).trim()
      : String(fromParams).trim();
  }

  if (typeof window !== "undefined") {
    const parts = window.location.pathname.split("/").filter(Boolean);
    const projIdx = parts.findIndex((p) => p === "projects");
    if (projIdx !== -1 && parts[projIdx + 1]) {
      return decodeURIComponent(parts[projIdx + 1]);
    }
  }

  return "";
}

function normalizeRoleKey(role) {
  return String(role || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

function isOwnerOrCoOwner(role) {
  const k = normalizeRoleKey(role);
  return ["OWNER", "COOWNER", "ADMIN"].includes(k);
}

function isCompletedStage(stageName) {
  return /^(done|completed|complete|closed|finished)$/i.test(
    String(stageName || "").trim(),
  );
}

function getPriorityStyle(priority) {
  switch (priority) {
    case "High":
      return "border-rose-500/35 bg-rose-500/15 text-rose-300";
    case "Low":
      return "border-emerald-500/35 bg-emerald-500/15 text-emerald-300";
    default:
      return "border-amber-500/35 bg-amber-500/15 text-amber-300";
  }
}

function phaseKey(val) {
  return String(val || "")
    .toLowerCase()
    .replace(/^phase\s*\d+\s*:\s*/i, "")
    .replace(/[^a-z0-9]/g, "");
}

function matchesPhase(taskStatus, phaseName) {
  const a = String(taskStatus || "")
    .trim()
    .toLowerCase();
  const b = String(phaseName || "")
    .trim()
    .toLowerCase();
  if (!a && phaseName === DEFAULT_PHASES[0]) return true;
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true;

  const ka = phaseKey(taskStatus);
  const kb = phaseKey(phaseName);
  return Boolean(ka && kb && (ka === kb || ka.includes(kb) || kb.includes(ka)));
}

function toDatetimeLocalValue(deadline) {
  if (!deadline) return "";
  const d = new Date(deadline);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

async function safeFetchJson(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(url, {
      cache: "no-store",
      ...options,
      signal: controller.signal,
    });
    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { message: text || `HTTP ${res.status}` };
    }
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

function extractTaskArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  const candidates = [
    payload.tasks,
    payload.projectTasks,
    payload.data?.tasks,
    payload.project?.tasks,
    payload.items,
    payload.data,
  ];
  for (const c of candidates) {
    if (Array.isArray(c)) return c;
  }
  return [];
}

function normalizeSubtasks(raw) {
  const list = Array.isArray(raw?.subtasks)
    ? raw.subtasks
    : Array.isArray(raw?.checklist)
      ? raw.checklist
      : [];
  return list.map((item, i) => {
    if (typeof item === "string") {
      return { id: `sub-${i}`, title: item, completed: false };
    }
    return {
      id: item?._id || item?.id || `sub-${i}`,
      title: item?.title || item?.text || item?.name || "Subtask",
      completed: Boolean(item?.completed ?? item?.done ?? false),
    };
  });
}

function normalizeComments(raw) {
  const list = Array.isArray(raw?.comments) ? raw.comments : [];
  return list.map((c, i) => {
    if (typeof c === "string") {
      return {
        id: `cmt-${i}`,
        text: c,
        authorEmail: "Member",
        createdAt: null,
      };
    }
    return {
      id: c?._id || c?.id || `cmt-${i}`,
      text: c?.text || c?.message || c?.content || c?.comment || "",
      authorEmail: c?.authorEmail || c?.userEmail || c?.author || "Member",
      createdAt: c?.createdAt || null,
    };
  });
}

function normalizeTask(raw, fallbackPhase = DEFAULT_PHASES[0]) {
  const obj = raw?.task || raw?.createdTask || raw?.data || raw || {};
  return {
    ...obj,
    _id:
      obj._id ||
      obj.id ||
      obj.taskId ||
      `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: obj.title || obj.name || "Untitled Task",
    notes: obj.notes || obj.description || "",
    status: obj.status || obj.stage || obj.phase || fallbackPhase,
    priority: obj.priority || "Medium",
    assigneeEmail: (
      obj.assigneeEmail ||
      obj.assignee ||
      obj.assignedTo ||
      obj.memberEmail ||
      ""
    )
      .toLowerCase()
      .trim(),
    deadline: obj.deadline || obj.dueDate || null,
    createdAt: obj.createdAt || new Date().toISOString(),
    subtasks: normalizeSubtasks(obj),
    comments: normalizeComments(obj),
  };
}

export default function ProjectBoardPage() {
  const params = useParams();
  const projectId = String(params?.id || params?.projectId || "").trim();
  const activeProjectId = useMemo(() => resolveProjectId(params), [params]);

  const { data: session } = useSession();
  const currentUserEmail = (session?.user?.email || "").toLowerCase().trim();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [apiInfo, setApiInfo] = useState("");

  const [filterMode, setFilterMode] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [compactCards, setCompactCards] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Add member form state
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState("MEMBER");
  const [addingMember, setAddingMember] = useState(false);

  // Create task form state
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newPhase, setNewPhase] = useState(DEFAULT_PHASES[0]);
  const [newPriority, setNewPriority] = useState("Medium");
  const [newAssignee, setNewAssignee] = useState("");
  const [newDeadline, setNewDeadline] = useState("");
  const [savingTask, setSavingTask] = useState(false);

  // Edit task state
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editPriority, setEditPriority] = useState("Medium");
  const [editAssignee, setEditAssignee] = useState("");
  const [editDeadline, setEditDeadline] = useState("");

  // Expandable Subtasks & Comments per task
  const [openDetailsTaskId, setOpenDetailsTaskId] = useState(null);
  const [subtaskDrafts, setSubtaskDrafts] = useState({});
  const [commentDrafts, setCommentDrafts] = useState({});

  const userRole = useMemo(() => {
    if (project?.role) return String(project.role).toUpperCase();
    const owner = String(project?.ownerEmail || "")
      .toLowerCase()
      .trim();
    if (currentUserEmail && owner === currentUserEmail) return "OWNER";
    const found = (project?.members || []).find(
      (m) =>
        String(m?.email || "")
          .toLowerCase()
          .trim() === currentUserEmail,
    );
    return found?.role ? String(found.role).toUpperCase() : "OWNER";
  }, [project, currentUserEmail]);

  const canManageProject = isOwnerOrCoOwner(userRole);

  // Ensure current user (Owner / Co-Owner) and project owner are always in assignee options
  const assignableMembers = useMemo(() => {
    const map = new Map();
    const ownerEmail = String(project?.ownerEmail || "")
      .toLowerCase()
      .trim();

    if (ownerEmail) {
      map.set(ownerEmail, {
        email: ownerEmail,
        label: `${ownerEmail} (Owner)`,
      });
    }

    if (currentUserEmail && canManageProject) {
      map.set(currentUserEmail, {
        email: currentUserEmail,
        label:
          currentUserEmail === ownerEmail
            ? `${currentUserEmail} (Owner / You)`
            : `${currentUserEmail} (You)`,
      });
    }

    for (const m of members) {
      const email = String(m?.email || "")
        .toLowerCase()
        .trim();
      if (!email) continue;
      if (!map.has(email)) {
        map.set(email, {
          email,
          label: m?.name ? `${m.name} (${email})` : email,
        });
      }
    }

    return Array.from(map.values());
  }, [members, project?.ownerEmail, currentUserEmail, canManageProject]);

  const refreshMembersOnly = useCallback(async () => {
    const activeId = activeProjectId || resolveProjectId(params);
    const res = await safeFetchJson(
      activeId
        ? `/api/members?projectId=${encodeURIComponent(activeId)}`
        : "/api/members",
    );
    if (res.ok) {
      const people = Array.isArray(res.data)
        ? res.data
        : res.data?.people || res.data?.members || res.data?.users || [];
      setMembers(Array.isArray(people) ? people : []);
    }
  }, [params, activeProjectId]);

  const loadBoard = useCallback(async () => {
    const activeId = activeProjectId || resolveProjectId(params);
    if (!activeId) {
      setLoading(false);
      setError("Could not detect project ID from URL.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [projRes, tasksRes, membersRes] = await Promise.all([
        safeFetchJson(`/api/projects/${encodeURIComponent(activeId)}`),
        safeFetchJson(`/api/projects/${encodeURIComponent(activeId)}/tasks`),
        safeFetchJson(`/api/members?projectId=${encodeURIComponent(activeId)}`),
      ]);

      const projObj = projRes.ok
        ? projRes.data?.project || projRes.data?.data || projRes.data
        : null;

      if (projObj && typeof projObj === "object") {
        setProject(projObj);
      } else if (!projRes.ok && projRes.status !== 404) {
        setError(
          projRes.data?.message || `Project load error (${projRes.status})`,
        );
      }

      const endpointTasks = tasksRes.ok ? extractTaskArray(tasksRes.data) : [];
      const embeddedTasks = extractTaskArray(projObj || projRes.data);
      const chosen = endpointTasks.length > 0 ? endpointTasks : embeddedTasks;

      setApiInfo(
        `Project ID: ${activeId} • /api/projects/${activeId} (${projRes.status}) • /tasks (${tasksRes.status}, ${endpointTasks.length}) • embedded (${embeddedTasks.length})`,
      );

      setTasks(chosen.map((t) => normalizeTask(t, DEFAULT_PHASES[0])));

      if (!projRes.ok && !tasksRes.ok) {
        setError(
          tasksRes.data?.message ||
            projRes.data?.message ||
            "Could not load project or tasks from API",
        );
      }

      if (membersRes.ok) {
        const people = Array.isArray(membersRes.data)
          ? membersRes.data
          : membersRes.data?.people ||
            membersRes.data?.members ||
            membersRes.data?.users ||
            [];
        setMembers(Array.isArray(people) ? people : []);
      }
    } catch (err) {
      setError(
        err?.name === "AbortError"
          ? "Request timed out while loading board"
          : err?.message || "Failed to load project board",
      );
    } finally {
      setLoading(false);
    }
  }, [params, activeProjectId]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const phases = useMemo(() => {
    const rawPhases = Array.isArray(project?.phases)
      ? project.phases
      : Array.isArray(project?.columns)
        ? project.columns
        : [];

    const custom = rawPhases
      .map((p) => (typeof p === "string" ? p : p?.name || p?.title))
      .filter(Boolean);

    return Array.from(new Set([...DEFAULT_PHASES, ...custom]));
  }, [project]);

  const stats = useMemo(() => {
    const now = Date.now();
    let overdue = 0;
    let dueSoon = 0;
    let unassigned = 0;
    let completed = 0;

    for (const t of tasks) {
      if (isCompletedStage(t.status)) {
        completed += 1;
        continue;
      }
      if (!t.assigneeEmail) {
        unassigned += 1;
      }
      if (t.deadline) {
        const ts = new Date(t.deadline).getTime();
        if (!Number.isNaN(ts)) {
          const diff = ts - now;
          if (diff < 0) overdue += 1;
          else if (diff <= 48 * 60 * 60 * 1000) dueSoon += 1;
        }
      }
    }

    const completionPct =
      tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0;

    return { overdue, dueSoon, unassigned, completed, completionPct };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const now = Date.now();
    const q = searchQuery.trim().toLowerCase();

    const list = tasks.filter((t) => {
      const assignee = String(t.assigneeEmail || "")
        .toLowerCase()
        .trim();

      if (filterMode === "mine" && assignee !== currentUserEmail) return false;
      if (filterMode === "unassigned" && assignee) return false;
      if (filterMode === "overdue") {
        if (!t.deadline || isCompletedStage(t.status)) return false;
        const ts = new Date(t.deadline).getTime();
        if (Number.isNaN(ts) || ts >= now) return false;
      }
      if (filterMode === "COMPLETED") {
        return isTaskDone(t);
      }

      if (
        priorityFilter !== "all" &&
        String(t.priority || "Medium").toLowerCase() !==
          priorityFilter.toLowerCase()
      ) {
        return false;
      }

      if (q) {
        const hay =
          `${t.title || ""} ${t.notes || ""} ${assignee}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "deadline") {
        const ta = a.deadline ? new Date(a.deadline).getTime() : Infinity;
        const tb = b.deadline ? new Date(b.deadline).getTime() : Infinity;
        return ta - tb;
      }
      const ca = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const cb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return cb - ca;
    });
  }, [
    tasks,
    filterMode,
    priorityFilter,
    sortBy,
    searchQuery,
    currentUserEmail,
  ]);

  const tasksByPhase = useMemo(() => {
    const map = new Map();
    for (const p of phases) {
      map.set(p, []);
    }

    for (const task of filteredTasks) {
      const matched = phases.find((p) => matchesPhase(task.status, p));
      const targetPhase = matched || phases[0] || DEFAULT_PHASES[0];
      if (!map.has(targetPhase)) {
        map.set(targetPhase, []);
      }
      map.get(targetPhase).push(task);
    }

    return map;
  }, [filteredTasks, phases]);

  async function handleAddMember(e) {
    e.preventDefault();
    const activeId = activeProjectId || resolveProjectId(params);
    if (!memberEmail.trim() || !activeId) return;

    setAddingMember(true);
    setError("");

    try {
      const { ok, status, data } = await safeFetchJson(
        `/api/projects/${encodeURIComponent(activeId)}/members`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: memberEmail.trim().toLowerCase(),
            role: memberRole,
          }),
        },
      );

      if (!ok) {
        setError(data?.message || `Failed to add member (HTTP ${status})`);
        return;
      }

      setMemberEmail("");
      setMemberRole("MEMBER");
      setShowAddMemberModal(false);
      await refreshMembersOnly();
    } catch {
      setError("Failed to add member");
    } finally {
      setAddingMember(false);
    }
  }

  async function handleCreateTask(e) {
    e.preventDefault();
    const activeId = activeProjectId || resolveProjectId(params);
    if (!newTitle.trim() || !activeId) return;
    setSavingTask(true);
    setError("");

    const cleanAssignee = String(newAssignee || "")
      .toLowerCase()
      .trim();

    const payload = {
      title: newTitle.trim(),
      notes: newNotes.trim(),
      description: newNotes.trim(),
      status: newPhase,
      stage: newPhase,
      priority: newPriority,
      assigneeEmail: cleanAssignee,
      assignee: cleanAssignee,
      deadline: newDeadline || null,
    };

    try {
      const { ok, status, data } = await safeFetchJson(
        `/api/projects/${encodeURIComponent(activeId)}/tasks`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      if (!ok) {
        setError(data?.message || `Failed to create task (HTTP ${status})`);
        return;
      }

      const created = normalizeTask(
        data?.task || data?.createdTask || data?.data || data || payload,
        newPhase,
      );
      if (!created.title || created.title === "Untitled Task") {
        created.title = payload.title;
      }
      if (!created.status) created.status = newPhase;
      if (!created.assigneeEmail) created.assigneeEmail = cleanAssignee;
      if (!created.notes) created.notes = payload.notes;

      setTasks((prev) => [created, ...prev]);
      setNewTitle("");
      setNewNotes("");
      setNewAssignee("");
      setNewDeadline("");
      setShowAssignModal(false);
      await refreshMembersOnly();
    } catch {
      setError("Failed to create task");
    } finally {
      setSavingTask(false);
    }
  }

  function startEditingTask(task) {
    setEditingTaskId(task._id);
    setEditTitle(task.title || "");
    setEditNotes(task.notes || "");
    setEditPriority(task.priority || "Medium");
    setEditAssignee(task.assigneeEmail || "");
    setEditDeadline(toDatetimeLocalValue(task.deadline));
  }

  async function handleSaveEdit(e, taskId) {
    e.preventDefault();
    if (!editTitle.trim()) return;
    const trimmedAssignee = String(editAssignee || "")
      .toLowerCase()
      .trim();
    await handleTaskUpdate(taskId, {
      title: editTitle.trim(),
      notes: editNotes.trim(),
      description: editNotes.trim(),
      priority: editPriority,
      assigneeEmail: trimmedAssignee,
      assignee: trimmedAssignee,
      deadline: editDeadline || null,
    });
    setEditingTaskId(null);
  }

  async function handleTaskUpdate(taskId, patch) {
    const activeId = activeProjectId || resolveProjectId(params);
    if (!activeId || !taskId) return;
    setError("");

    const normalizedPatch = { ...patch };
    if (
      Object.prototype.hasOwnProperty.call(normalizedPatch, "assigneeEmail")
    ) {
      normalizedPatch.assigneeEmail = String(
        normalizedPatch.assigneeEmail || "",
      )
        .toLowerCase()
        .trim();
    }
    if (Object.prototype.hasOwnProperty.call(normalizedPatch, "assignee")) {
      normalizedPatch.assignee = String(normalizedPatch.assignee || "")
        .toLowerCase()
        .trim();
    }

    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, ...normalizedPatch } : t)),
    );

    try {
      const endpoint = `/api/projects/${encodeURIComponent(
        activeId,
      )}/tasks/${encodeURIComponent(taskId)}`;

      let res = await safeFetchJson(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(normalizedPatch),
      });

      if (res.status === 405) {
        res = await safeFetchJson(endpoint, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(normalizedPatch),
        });
      }

      if (!res.ok) {
        setError(
          res.data?.message || `Failed to update task (HTTP ${res.status})`,
        );
        await loadBoard();
        return;
      }

      if (
        Object.prototype.hasOwnProperty.call(
          normalizedPatch,
          "assigneeEmail",
        ) ||
        Object.prototype.hasOwnProperty.call(normalizedPatch, "assignee") ||
        Object.prototype.hasOwnProperty.call(normalizedPatch, "status")
      ) {
        await refreshMembersOnly();
      }
    } catch {
      setError("Failed to update task");
    }
  }

  async function handleDeleteTask(taskId) {
    const activeId = activeProjectId || resolveProjectId(params);
    if (!activeId || !taskId) return;
    setError("");
    setTasks((prev) => prev.filter((t) => t._id !== taskId));

    try {
      const { ok, data } = await safeFetchJson(
        `/api/projects/${encodeURIComponent(activeId)}/tasks/${encodeURIComponent(
          taskId,
        )}`,
        { method: "DELETE" },
      );
      if (!ok) {
        setError(data?.message || "Failed to delete task");
        await loadBoard();
        return;
      }
      await refreshMembersOnly();
    } catch {
      setError("Failed to delete task");
    }
  }

 async function handleToggleTaskComplete(task) {
  const tid = String(task?._id || task?.id || "");
  if (!tid) return;

  const currentlyDone = isTaskDone(task);
  const nextDone = !currentlyDone;
  const nextStatus = nextDone ? "Completed" : "Phase 1: Planning";

  // 1. Update UI state immediately so the badge/mark shows right away
  setTasks((prev) =>
    prev.map((t) => {
      const id = String(t?._id || t?.id || "");
      if (id !== tid) return t;
      return {
        ...t,
        status: nextStatus,
        stage: nextStatus,
        completed: nextDone,
      };
    })
  );

  // 2. Persist change to backend
  const activeId = activeProjectId || resolveProjectId(params);
  if (activeId) {
    await fetch(
      `/api/projects/${encodeURIComponent(activeId)}/tasks/${encodeURIComponent(tid)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          stage: nextStatus,
          completed: nextDone,
        }),
      }
    );
  }

  // 3. Re-sync board data from server
  if (typeof loadBoard === "function") {
    await loadBoard();
  }
}

  async function handleAddSubtask(e, task) {
    e.preventDefault();
    const draft = String(subtaskDrafts[task._id] || "").trim();
    if (!draft) return;

    const nextSubtasks = [
      ...(task.subtasks || []),
      {
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: draft,
        completed: false,
      },
    ];

    setSubtaskDrafts((prev) => ({ ...prev, [task._id]: "" }));
    await handleTaskUpdate(task._id, {
      subtasks: nextSubtasks,
      checklist: nextSubtasks,
    });
  }

  async function handleToggleSubtask(task, subtaskId) {
    const nextSubtasks = (task.subtasks || []).map((s) =>
      s.id === subtaskId ? { ...s, completed: !s.completed } : s,
    );
    await handleTaskUpdate(task._id, {
      subtasks: nextSubtasks,
      checklist: nextSubtasks,
    });
  }

  async function handleAddComment(e, task) {
    e.preventDefault();
    const text = String(commentDrafts[task._id] || "").trim();
    if (!text) return;

    const nextComments = [
      ...(task.comments || []),
      {
        id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text,
        authorEmail: currentUserEmail || "You",
        createdAt: new Date().toISOString(),
      },
    ];

    setCommentDrafts((prev) => ({ ...prev, [task._id]: "" }));
    await handleTaskUpdate(task._id, { comments: nextComments });
  }

  const projectAuditHref = activeProjectId
    ? `/dashboard/audit-log?projectId=${encodeURIComponent(activeProjectId)}`
    : "/dashboard/audit-log";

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
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-white">
                {project?.title || project?.name || "Project"} — Tasks
              </h1>
              <span className="rounded-md border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-300">
                YOUR ROLE: {userRole}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {tasks.length} task{tasks.length === 1 ? "" : "s"} •{" "}
              {assignableMembers.length || members.length || 1} member
              {(assignableMembers.length || members.length || 1) === 1
                ? ""
                : "s"}{" "}
              • {stats.completed}/{tasks.length} completed (
              {stats.completionPct}%)
            </p>
            <div className="mt-2 h-1.5 w-64 max-w-full overflow-hidden rounded-full bg-slate-800">
              <div
                style={{ width: `${stats.completionPct}%` }}
                className="h-full bg-emerald-500 transition-all"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <button
              type="button"
              onClick={loadBoard}
              className="rounded-xl border border-slate-700 bg-[#0F1624] px-3.5 py-2 font-medium text-slate-200 transition hover:border-emerald-500 hover:text-white"
            >
              Refresh
            </button>
            <Link
              href={`/dashboard/projects/${encodeURIComponent(projectId)}/members`}
              className="rounded-xl border border-slate-700 bg-[#0F1624] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-500 hover:text-white"
            >
              Members ({members.length})
            </Link>
            <Link
              href={projectAuditHref}
              className="rounded-xl border border-slate-700 bg-[#0F1624] px-3.5 py-2 font-medium text-slate-200 transition hover:border-emerald-500 hover:text-white"
            >
              Project Audit Log
            </Link>
            <ProjectExportButtons project={project} tasks={tasks} />
            {canManageProject && (
              <button
                type="button"
                onClick={() => {
                  setShowAddMemberModal((prev) => !prev);
                  setShowAssignModal(false);
                }}
                className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 font-medium text-emerald-200 transition hover:bg-emerald-500/25 hover:text-white"
              >
                {showAddMemberModal ? "Close Invite" : "+ Add Member"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowAssignModal((prev) => !prev);
                setShowAddMemberModal(false);
              }}
              className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white transition hover:bg-emerald-500"
            >
              {showAssignModal ? "Hide Form" : "+ Assign Task"}
            </button>
          </div>
        </div>

        {showAddMemberModal && canManageProject && (
          <form
            onSubmit={handleAddMember}
            style={{ marginTop: "20px" }}
            className="w-full rounded-2xl border border-slate-800 bg-[#0F1624]/90 p-5"
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: "16px",
              }}
            >
              <div>
                <label className="block text-xs text-slate-300">
                  Member Email
                </label>
                <input
                  type="email"
                  required
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  placeholder="teammate@example.com"
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300">Role</label>
                <select
                  value={memberRole}
                  onChange={(e) => setMemberRole(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-white"
                >
                  <option value="MEMBER">Member</option>
                  <option value="CO_OWNER">Co-Owner</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="submit"
                disabled={addingMember}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {addingMember ? "Adding..." : "Add to Project"}
              </button>
            </div>
          </form>
        )}

        {showAssignModal && (
          <form
            onSubmit={handleCreateTask}
            style={{ marginTop: "20px" }}
            className="w-full rounded-2xl border border-slate-800 bg-[#0F1624]/90 p-5"
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: "16px",
              }}
            >
              <div>
                <label className="block text-xs text-slate-300">
                  Task Title
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300">Phase</label>
                <select
                  value={newPhase}
                  onChange={(e) => setNewPhase(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-white"
                >
                  {phases.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300">Priority</label>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-white"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300">
                  Assignee (Self or Member)
                </label>
                <select
                  value={newAssignee}
                  onChange={(e) => setNewAssignee(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-white"
                >
                  <option value="">Unassigned</option>
                  {assignableMembers.map((person) => (
                    <option key={person.email} value={person.email}>
                      {person.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300">Deadline</label>
                <input
                  type="datetime-local"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300">Notes</label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="submit"
                disabled={savingTask}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {savingTask ? "Creating..." : "Create Task"}
              </button>
            </div>
          </form>
        )}

        <div className="fluid-grid-auto my-6">
          <div
            style={{
              border: "1px solid rgba(244, 63, 94, 0.25)",
              background: "rgba(244, 63, 94, 0.06)",
              borderRadius: "16px",
              padding: "16px 20px",
            }}
          >
            <span className="text-xs text-rose-300/85">Overdue</span>
            <p className="mt-1 text-xl font-bold text-rose-300">
              {stats.overdue}
            </p>
          </div>
          <div
            style={{
              border: "1px solid rgba(245, 158, 11, 0.25)",
              background: "rgba(245, 158, 11, 0.06)",
              borderRadius: "16px",
              padding: "16px 20px",
            }}
          >
            <span className="text-xs text-amber-300/85">Due Soon (48h)</span>
            <p className="mt-1 text-xl font-bold text-amber-300">
              {stats.dueSoon}
            </p>
          </div>
          <div
            style={{
              border: "1px solid #1e293b",
              background: "rgba(15, 23, 42, 0.85)",
              borderRadius: "16px",
              padding: "16px 20px",
            }}
          >
            <span className="text-xs text-slate-400">Unassigned</span>
            <p className="mt-1 text-xl font-bold text-white">
              {stats.unassigned}
            </p>
          </div>
          <div
            style={{
              border: "1px solid rgba(16, 185, 129, 0.25)",
              background: "rgba(16, 185, 129, 0.06)",
              borderRadius: "16px",
              padding: "16px 20px",
            }}
          >
            <span className="text-xs text-emerald-300/85">Completed</span>
            <p className="mt-1 text-xl font-bold text-emerald-300">
              {stats.completed}
            </p>
          </div>
        </div>

        <div className="mb-6 flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0F1624]/75 p-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "all", label: "All Tasks" },
              { id: "mine", label: "My Tasks" },
              { id: "unassigned", label: "Unassigned" },
              { id: "overdue", label: "Overdue" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`rounded-xl border px-3 py-1.5 font-medium transition ${
                  filterMode === tab.id
                    ? "border-emerald-500 bg-emerald-600 text-white"
                    : "border-slate-700/80 bg-[#090D16] text-slate-300 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-xl border border-slate-700/80 bg-[#090D16] px-3 py-1.5 text-slate-200 outline-none"
            >
              <option value="all">All Priorities</option>
              <option value="High">High Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="Low">Low Priority</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-slate-700/80 bg-[#090D16] px-3 py-1.5 text-slate-200 outline-none"
            >
              <option value="newest">Sort: Newest</option>
              <option value="deadline">Sort: Deadline</option>
            </select>

            <button
              type="button"
              onClick={() => setCompactCards((prev) => !prev)}
              className="rounded-xl border border-slate-700/80 bg-[#090D16] px-3 py-1.5 font-medium text-slate-300 transition hover:text-white"
            >
              {compactCards ? "Expanded Cards" : "Compact Cards"}
            </button>
            <button
              type="button"
              onClick={() => setFilterMode("COMPLETED")}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                filterMode === "COMPLETED"
                  ? "bg-emerald-600 text-white"
                  : "border border-slate-700 bg-[#090D16] text-slate-300 hover:text-white"
              }`}
            >
              Completed
            </button>
          </div>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search title, notes, or email..."
            className="w-full rounded-xl border border-slate-700/80 bg-[#090D16] px-3.5 py-1.5 text-slate-200 outline-none focus:border-emerald-500 sm:w-64"
          />
        </div>

        {error && (
          <p
            style={{ marginBottom: "20px" }}
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300"
          >
            {error}
          </p>
        )}

        {!loading && tasks.length === 0 && apiInfo && (
          <p
            style={{ marginBottom: "20px" }}
            className="rounded-xl border border-slate-800 bg-[#0F1624]/70 px-4 py-2 text-[11px] text-slate-400"
          >
            {apiInfo}
          </p>
        )}

        {loading ? (
          <div className="mt-8 flex items-center gap-3 text-sm text-slate-400">
            <span>Loading tasks...</span>
            <button
              type="button"
              onClick={loadBoard}
              className="rounded-lg border border-slate-700 bg-[#0F1624] px-3 py-1 text-xs text-slate-200 hover:border-emerald-500"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="fluid-board-columns">
            {phases.map((phase, phaseIdx) => {
              const phaseTasks = tasksByPhase.get(phase) || [];

              return (
                <section
                  key={phase}
                  style={{
                    border: "1px solid #1e293b",
                    background: "rgba(15, 23, 42, 0.8)",
                    borderRadius: "16px",
                    padding: "16px",
                    marginBottom:
                      phaseIdx === phases.length - 1 ? "0px" : "18px",
                    width: "100%",
                  }}
                >
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-white">
                      {phase}
                    </h2>
                    <span className="rounded-full border border-slate-700 bg-slate-800/90 px-2.5 py-0.5 text-[11px] font-semibold text-slate-200">
                      {phaseTasks.length}
                    </span>
                  </div>

                  {phaseTasks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-800/90 p-6 text-center text-xs text-slate-500">
                      No tasks in {phase}
                    </div>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: compactCards ? "14px" : "18px",
                      }}
                    >
                      {phaseTasks.map((task, idx) => {
                        const tid = task._id || `${phase}-${idx}`;
                        const assignee = task.assigneeEmail || "";
                        const isEditing = editingTaskId === tid;
                        const isDetailsOpen = openDetailsTaskId === tid;
                        const subtasks = task.subtasks || [];
                        const done = isTaskDone(task);
                        const completedSubtasks = subtasks.filter(
                          (s) => s.completed,
                        ).length;
                        const comments = task.comments || [];
                        const canModifyTask =
                          canManageProject || assignee === currentUserEmail;

                        return (
                          <div
                            key={tid}
                            style={{
                              padding: compactCards ? "14px" : "16px",
                              borderRadius: "12px",
                              marginBottom:
                                idx === phaseTasks.length - 1 ? "0px" : "14px",
                            }}
                            className="border border-slate-800/90 bg-[#090D16]/95 text-xs transition hover:border-slate-700"
                          >
                            {isEditing ? (
                              <form
                                onSubmit={(e) => handleSaveEdit(e, tid)}
                                className="space-y-2.5"
                              >
                                <input
                                  type="text"
                                  required
                                  value={editTitle}
                                  onChange={(e) => setEditTitle(e.target.value)}
                                  className="w-full rounded-lg border border-slate-700 bg-[#0F1624] px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
                                />
                                <input
                                  type="text"
                                  value={editNotes}
                                  onChange={(e) => setEditNotes(e.target.value)}
                                  placeholder="Notes..."
                                  className="w-full rounded-lg border border-slate-700 bg-[#0F1624] px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
                                />
                                <div className="flex flex-wrap gap-2">
                                  <select
                                    value={editPriority}
                                    onChange={(e) =>
                                      setEditPriority(e.target.value)
                                    }
                                    className="rounded-lg border border-slate-700 bg-[#0F1624] px-2.5 py-1.5 text-xs text-white"
                                  >
                                    <option value="Low">Low</option>
                                    <option value="Medium">Medium</option>
                                    <option value="High">High</option>
                                  </select>
                                  {canManageProject && (
                                    <select
                                      value={editAssignee}
                                      onChange={(e) =>
                                        setEditAssignee(e.target.value)
                                      }
                                      className="rounded-lg border border-slate-700 bg-[#0F1624] px-2.5 py-1.5 text-xs text-white"
                                    >
                                      <option value="">Unassigned</option>
                                      {assignableMembers.map((person) => (
                                        <option
                                          key={person.email}
                                          value={person.email}
                                        >
                                          {person.label}
                                        </option>
                                      ))}
                                    </select>
                                  )}
                                  <input
                                    type="datetime-local"
                                    value={editDeadline}
                                    onChange={(e) =>
                                      setEditDeadline(e.target.value)
                                    }
                                    className="rounded-lg border border-slate-700 bg-[#0F1624] px-2.5 py-1.5 text-xs text-white"
                                  />
                                </div>
                                <div className="flex justify-end gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setEditingTaskId(null)}
                                    className="rounded-lg border border-slate-700 bg-[#0F1624] px-3 py-1 text-[11px] text-slate-300 hover:text-white"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="submit"
                                    className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                                  >
                                    Save
                                  </button>
                                </div>
                              </form>
                            ) : (
                              <>
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="text-sm font-semibold text-white">
                                    {task.title}
                                  </h3>
                                  <div className="flex shrink-0 items-center gap-1.5">
                                    <span
                                      className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${getPriorityStyle(
                                        task.priority,
                                      )}`}
                                    >
                                      {task.priority || "Medium"}
                                    </span>
                                    {canManageProject && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => startEditingTask(task)}
                                          className="rounded-md border border-slate-700 bg-[#0F1624] px-2 py-0.5 text-[10px] font-medium text-slate-200 hover:border-emerald-500 hover:text-white"
                                        >
                                          Edit
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteTask(tid)}
                                          className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium text-rose-300 hover:bg-rose-500/20"
                                        >
                                          Del
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleToggleTaskComplete(task)
                                          }
                                          className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold transition ${
                                            done
                                              ? "border border-emerald-500/40 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                                              : "border border-slate-700 bg-[#0F1624] text-slate-200 hover:border-emerald-500 hover:text-emerald-300"
                                          }`}
                                        >
                                          {done
                                            ? "✓ Completed"
                                            : "Mark Complete"}
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>

                                {!compactCards && task.notes && (
                                  <p className="mt-1.5 text-xs text-slate-400">
                                    {task.notes}
                                  </p>
                                )}

                                <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                                  {assignee && (
                                    <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                                      Assignee: {assignee}
                                    </span>
                                  )}
                                  {task.deadline && (
                                    <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-amber-300">
                                      Due:{" "}
                                      {new Date(task.deadline).toLocaleString(
                                        [],
                                        {
                                          day: "numeric",
                                          month: "short",
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        },
                                      )}
                                    </span>
                                  )}
                                </div>
                              </>
                            )}

                            {/* Subtasks & Comments */}
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenDetailsTaskId(
                                    isDetailsOpen ? null : tid,
                                  )
                                }
                                className="rounded-md border border-slate-800 bg-[#0F1624]/90 px-2.5 py-1 font-medium text-slate-300 transition hover:border-emerald-500/50 hover:text-white"
                              >
                                ✓ Subtasks ({completedSubtasks}/
                                {subtasks.length}) • 💬 Comments (
                                {comments.length})
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenDetailsTaskId(
                                    isDetailsOpen ? null : tid,
                                  )
                                }
                                className="text-emerald-300 hover:underline"
                              >
                                {isDetailsOpen ? "Hide" : "Open"}
                              </button>
                            </div>

                            {isDetailsOpen && (
                              <div className="mt-3 space-y-3 rounded-xl border border-slate-800/90 bg-[#0F1624]/70 p-3">
                                <div>
                                  <p className="text-[11px] font-semibold text-slate-200">
                                    Subtasks ({completedSubtasks}/
                                    {subtasks.length})
                                  </p>
                                  <div className="mt-1.5 space-y-1.5">
                                    {subtasks.map((sub) => (
                                      <label
                                        key={sub.id}
                                        className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-300"
                                      >
                                        <input
                                          type="checkbox"
                                          disabled={!canModifyTask}
                                          checked={Boolean(sub.completed)}
                                          onChange={() =>
                                            handleToggleSubtask(task, sub.id)
                                          }
                                          className="rounded border-slate-600 bg-[#090D16] text-emerald-500"
                                        />
                                        <span
                                          className={
                                            sub.completed
                                              ? "line-through text-slate-500"
                                              : ""
                                          }
                                        >
                                          {sub.title}
                                        </span>
                                      </label>
                                    ))}
                                  </div>
                                  {canModifyTask && (
                                    <form
                                      onSubmit={(e) =>
                                        handleAddSubtask(e, task)
                                      }
                                      className="mt-2 flex gap-1.5"
                                    >
                                      <input
                                        type="text"
                                        value={subtaskDrafts[tid] || ""}
                                        onChange={(e) =>
                                          setSubtaskDrafts((prev) => ({
                                            ...prev,
                                            [tid]: e.target.value,
                                          }))
                                        }
                                        placeholder="Add subtask..."
                                        className="flex-1 rounded-lg border border-slate-700 bg-[#090D16] px-2.5 py-1 text-[11px] text-white outline-none focus:border-emerald-500"
                                      />
                                      <button
                                        type="submit"
                                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-500"
                                      >
                                        Add
                                      </button>
                                    </form>
                                  )}
                                </div>

                                <div className="border-t border-slate-800 pt-2.5">
                                  <p className="text-[11px] font-semibold text-slate-200">
                                    Comments ({comments.length})
                                  </p>
                                  <div className="mt-1.5 space-y-1.5">
                                    {comments.map((cmt) => (
                                      <div
                                        key={cmt.id}
                                        className="rounded-lg border border-slate-800 bg-[#090D16]/90 px-2.5 py-1.5 text-[11px]"
                                      >
                                        <p className="text-slate-200">
                                          {cmt.text}
                                        </p>
                                        <span className="text-[10px] text-slate-500">
                                          {cmt.authorEmail}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                  <form
                                    onSubmit={(e) => handleAddComment(e, task)}
                                    className="mt-2 flex gap-1.5"
                                  >
                                    <input
                                      type="text"
                                      value={commentDrafts[tid] || ""}
                                      onChange={(e) =>
                                        setCommentDrafts((prev) => ({
                                          ...prev,
                                          [tid]: e.target.value,
                                        }))
                                      }
                                      placeholder="Write a comment..."
                                      className="flex-1 rounded-lg border border-slate-700 bg-[#090D16] px-2.5 py-1 text-[11px] text-white outline-none focus:border-emerald-500"
                                    />
                                    <button
                                      type="submit"
                                      className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-700"
                                    >
                                      Post
                                    </button>
                                  </form>
                                </div>
                              </div>
                            )}

                            {/* Assignee & Phase Dropdowns */}
                            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3">
                              <select
                                disabled={!canManageProject}
                                value={assignee}
                                onChange={(e) =>
                                  handleTaskUpdate(tid, {
                                    assigneeEmail: e.target.value,
                                    assignee: e.target.value,
                                  })
                                }
                                className="flex-1 rounded-lg border border-slate-700/80 bg-[#0F1624] px-2.5 py-1.5 text-[11px] text-slate-200 outline-none disabled:opacity-60"
                              >
                                <option value="">Unassigned</option>
                                {assignableMembers.map((person) => (
                                  <option
                                    key={person.email}
                                    value={person.email}
                                  >
                                    {person.label}
                                  </option>
                                ))}
                              </select>

                              <select
                                disabled={!canModifyTask}
                                value={task.status || phase}
                                onChange={(e) =>
                                  handleTaskUpdate(tid, {
                                    status: e.target.value,
                                    stage: e.target.value,
                                  })
                                }
                                className="rounded-lg border border-slate-700/80 bg-[#0F1624] px-2.5 py-1.5 text-[11px] text-slate-200 outline-none disabled:opacity-60"
                              >
                                {phases.map((p) => (
                                  <option key={p} value={p}>
                                    {p}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
