"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import NotificationPanel from "@/components/NotificationPanel";

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/projects", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to load projects");
        return;
      }
      const list = Array.isArray(data)
        ? data
        : data.projects || data.data || [];
      setProjects(list);
    } catch {
      setError("Failed to load projects");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  async function handleCreateProject(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setError("");
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Could not create project");
        return;
      }
      setTitle("");
      setDescription("");
      setShowCreate(false);
      await loadProjects();
    } catch {
      setError("Could not create project");
    } finally {
      setCreating(false);
    }
  }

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
              className="text-sm font-medium text-indigo-300 transition hover:text-white"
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
            marginBottom: "24px",
          }}
        >
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Your Projects
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Open a project board or manage team members.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={loadProjects}
              className="rounded-xl border border-slate-700/90 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-indigo-500 hover:text-white"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setShowCreate((prev) => !prev)}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              {showCreate ? "Close Form" : "+ Create Project"}
            </button>
          </div>
        </div>

        {showCreate && (
          <form
            onSubmit={handleCreateProject}
            style={{ marginBottom: "24px" }}
            className="w-full rounded-2xl border border-slate-800 bg-slate-900/85 p-5"
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: "16px",
              }}
            >
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Project Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Q4 Platform Rollout"
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short project summary..."
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="submit"
                disabled={creating}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
              >
                {creating ? "Creating..." : "Save Project"}
              </button>
            </div>
          </form>
        )}

        {error && (
          <p
            style={{ marginBottom: "20px" }}
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300"
          >
            {error}
          </p>
        )}

        {loading ? (
          <p className="mt-8 text-sm text-slate-400">Loading projects...</p>
        ) : projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-10 text-center text-xs text-slate-400">
            No projects yet. Click &ldquo;+ Create Project&rdquo; to get started.
          </div>
        ) : (
          <div className="fluid-grid-auto">
            {projects.map((project, idx) => {
              const pid = project._id || project.id || `proj-${idx}`;
              const memberCount = Array.isArray(project.members)
                ? project.members.length
                : project.memberCount ?? null;
              const taskCount = Array.isArray(project.tasks)
                ? project.tasks.length
                : project.taskCount ?? null;

              return (
                <div
                  key={pid}
                  style={{ padding: "20px", borderRadius: "16px" }}
                  className="flex flex-col justify-between border border-slate-800 bg-slate-900/85 text-xs transition hover:border-slate-700"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-semibold text-white">
                        {project.title || project.name || "Untitled Project"}
                      </h2>
                      {project.role && (
                        <span className="shrink-0 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-300">
                          {project.role}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400">
                      {project.description || "No description provided."}
                    </p>
                    {(memberCount !== null || taskCount !== null) && (
                      <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-400">
                        {taskCount !== null && (
                          <span className="rounded-md bg-slate-950 px-2.5 py-1">
                            {taskCount} task{taskCount === 1 ? "" : "s"}
                          </span>
                        )}
                        {memberCount !== null && (
                          <span className="rounded-md bg-slate-950 px-2.5 py-1">
                            {memberCount} member{memberCount === 1 ? "" : "s"}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex items-center gap-3 border-t border-slate-800/80 pt-3.5">
                    <Link
                      href={`/dashboard/projects/${pid}`}
                      className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
                    >
                      Open Board
                    </Link>
                    <Link
                      href="/dashboard/members"
                      className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-1.5 text-xs font-medium text-slate-300 transition hover:text-white"
                    >
                      Members
                    </Link>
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