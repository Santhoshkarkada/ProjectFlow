"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import NotificationPanel from "@/components/NotificationPanel";

function getUniqueProjectMemberCount(proj) {
  if (!proj || typeof proj !== "object") return 0;

  const uniqueEmails = new Set();

  const addEmail = (val) => {
    const clean = String(val || "").toLowerCase().trim();
    if (clean) uniqueEmails.add(clean);
  };

  addEmail(proj.ownerEmail);
  addEmail(proj.createdBy);
  addEmail(proj.owner);
  addEmail(proj.userEmail);
  addEmail(proj.creatorEmail);

  if (Array.isArray(proj.members)) {
    for (const m of proj.members) {
      if (typeof m === "string") {
        addEmail(m);
      } else {
        addEmail(m?.email);
      }
    }
  }

  if (Array.isArray(proj.memberEmails)) {
    for (const e of proj.memberEmails) {
      addEmail(e);
    }
  }

  if (uniqueEmails.size > 0) {
    return uniqueEmails.size;
  }

  if (Array.isArray(proj.members) && proj.members.length > 0) {
    return proj.members.length;
  }

  return 0;
}

export default function ProjectsListPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/projects", { cache: "no-store" });
      const data = await res.json();

      if (!res.ok) {
        setError(data?.message || `Failed to load projects (${res.status})`);
        setProjects([]);
        return;
      }

      const list = Array.isArray(data)
        ? data
        : data?.projects || data?.items || [];
      setProjects(list);
    } catch {
      setError("Failed to load projects");
      setProjects([]);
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
          name: title.trim(),
          description: description.trim(),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data?.message || "Failed to create project");
        return;
      }

      setTitle("");
      setDescription("");
      setShowCreateForm(false);
      await loadProjects();
    } catch {
      setError("Failed to create project");
    } finally {
      setCreating(false);
    }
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
              className="text-sm font-semibold text-emerald-300"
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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Your Projects
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Open a project board or view that project&apos;s members and assignments.
            </p>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <button
              type="button"
              onClick={loadProjects}
              className="rounded-xl border border-slate-700 bg-[#0F1624] px-3.5 py-2 font-medium text-slate-200 transition hover:border-emerald-500 hover:text-white"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white transition hover:bg-emerald-500"
            >
              + Create Project
            </button>
          </div>
        </div>

        {showCreateForm && (
          <form
            onSubmit={handleCreateProject}
            className="mt-5 rounded-2xl border border-slate-800 bg-[#0F1624]/90 p-5"
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input
                type="text"
                placeholder="Project title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#090D16] px-3.5 py-2.5 text-xs text-white outline-none focus:border-emerald-500"
                required
              />
              <input
                type="text"
                placeholder="Short description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#090D16] px-3.5 py-2.5 text-xs text-white outline-none focus:border-emerald-500"
              />
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-xl border border-slate-700 bg-[#090D16] px-3.5 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
              >
                {creating ? "Creating..." : "Create"}
              </button>
            </div>
          </form>
        )}

        {error && (
          <p className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </p>
        )}

        {loading ? (
          <p className="mt-8 text-sm text-slate-400">Loading projects...</p>
        ) : projects.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-800 bg-[#0F1624]/50 p-8 text-center text-xs text-slate-400">
            No projects found yet.
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((proj) => {
              const pid = String(proj._id || proj.id);
              const memberCount = getUniqueProjectMemberCount(proj);

              return (
                <div
                  key={pid}
                  className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0F1624]/80 p-5"
                >
                  <div>
                    <h2 className="text-base font-bold text-white">
                      {proj.title || proj.name || "Untitled Project"}
                    </h2>
                    {proj.description && (
                      <p className="mt-1 text-xs text-slate-400">
                        {proj.description}
                      </p>
                    )}
                    <div className="mt-3">
                      <span className="rounded-md border border-slate-800 bg-[#090D16] px-2.5 py-1 text-[11px] text-slate-300">
                        {memberCount} {memberCount === 1 ? "member" : "members"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2.5 border-t border-slate-800/80 pt-4 text-xs">
                    <Link
                      href={`/dashboard/projects/${encodeURIComponent(pid)}`}
                      className="rounded-xl bg-emerald-600 px-3.5 py-2 font-semibold text-white transition hover:bg-emerald-500"
                    >
                      Open Board
                    </Link>
                    <Link
                      href={`/dashboard/projects/${encodeURIComponent(pid)}/members`}
                      className="rounded-xl border border-slate-700 bg-[#090D16] px-3.5 py-2 font-medium text-slate-200 transition hover:border-emerald-500 hover:text-white"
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