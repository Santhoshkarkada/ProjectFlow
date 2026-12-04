"use client";

import { useCallback, useEffect, useState } from "react";

function formatDue(dateVal) {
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

export default function ProjectMembersModal({
  open,
  onClose,
  projectId,
  projectTitle,
  members = [],
  tasks = [],
}) {
  const [roster, setRoster] = useState([]);
  const [loading, setLoading] = useState(false);

  const buildFromProps = useCallback(() => {
    const map = new Map();

    for (const m of members || []) {
      const email = String(m?.email || "").toLowerCase().trim();
      if (!email) continue;
      map.set(email, {
        email,
        name: String(m?.name || "").trim() || email.split("@")[0],
        role: m?.role || "MEMBER",
        assignedTasks: [],
      });
    }

    for (const t of tasks || []) {
      const tPid = String(t?.projectId || "").trim();
      if (projectId && tPid && tPid !== String(projectId)) continue;

      const assignee = String(
        t?.assigneeEmail || t?.assignee || t?.assignedTo || ""
      )
        .toLowerCase()
        .trim();
      if (!assignee || !map.has(assignee)) continue;

      map.get(assignee).assignedTasks.push({
        _id: String(t?._id || t?.id || ""),
        title: t?.title || t?.name || "Untitled Task",
        status: t?.status || t?.stage || "Phase 1: Planning",
        priority: t?.priority || "Medium",
        deadline: t?.deadline || t?.dueDate || null,
      });
    }

    return Array.from(map.values());
  }, [members, tasks, projectId]);

  const loadProjectOnlyMembers = useCallback(async () => {
    if (!projectId) {
      setRoster(buildFromProps());
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}/members`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data?.members)) {
        // Strictly keep only members returned for this project
        setRoster(data.members);
      } else {
        setRoster(buildFromProps());
      }
    } catch {
      setRoster(buildFromProps());
    } finally {
      setLoading(false);
    }
  }, [projectId, buildFromProps]);

  useEffect(() => {
    if (!open) return;
    setRoster(buildFromProps());
    loadProjectOnlyMembers();
  }, [open, buildFromProps, loadProjectOnlyMembers]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-800 bg-[#0F1624] p-6 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              Members in {projectTitle || "Project"} ({roster.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Showing only members in this project, their project role, and tasks assigned to them here.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadProjectOnlyMembers}
              className="rounded-lg border border-slate-700 bg-[#090D16] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-emerald-500 hover:text-white"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-[#090D16] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              Close
            </button>
          </div>
        </div>

        {loading && roster.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">
            Loading project members...
          </p>
        ) : roster.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">
            No members in this project yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {roster.map((person, idx) => {
              const assignedTasks = Array.isArray(person.assignedTasks)
                ? person.assignedTasks
                : [];

              return (
                <div
                  key={person.email || `pm-${idx}`}
                  className="rounded-xl border border-slate-800 bg-[#090D16]/80 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">
                          {person.name || person.email}
                        </span>
                        <span className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                          {person.role || "MEMBER"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">{person.email}</p>
                    </div>

                    <span className="rounded-full border border-slate-700 bg-[#0F1624] px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                      {assignedTasks.length}{" "}
                      {assignedTasks.length === 1 ? "task" : "tasks"} assigned
                    </span>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    {assignedTasks.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-slate-800/80 bg-[#0F1624]/40 px-3 py-2 text-[11px] text-slate-500">
                        No tasks assigned in this project
                      </p>
                    ) : (
                      assignedTasks.map((t, tIdx) => {
                        const due = formatDue(t.deadline);
                        return (
                          <div
                            key={t._id || t.id || `pt-${tIdx}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-[#0F1624]/70 px-3 py-2 text-xs"
                          >
                            <span className="font-medium text-slate-100">
                              {t.title}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {t.status || "In Progress"}
                              {t.priority ? ` • ${t.priority}` : ""}
                              {due ? ` • Due ${due}` : ""}
                            </span>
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
      </div>
    </div>
  );
}