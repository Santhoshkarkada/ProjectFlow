"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import NotificationPanel from "@/components/NotificationPanel";

export default function ProjectsListPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadProjects() {
      try {
        const res = await fetch("/api/projects", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          setError(data.message || "Failed to load projects");
        } else {
          setProjects(Array.isArray(data) ? data : data.projects || []);
        }
      } catch {
        setError("Failed to load projects");
      } finally {
        setLoading(false);
      }
    }
    loadProjects();
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="text-lg font-bold text-white">
              ProjectFlow
            </Link>
            <Link
              href="/dashboard/projects"
              className="text-sm font-medium text-indigo-400"
            >
              Projects
            </Link>
            <Link
              href="/dashboard/create"
              className="text-sm text-slate-300 hover:text-white"
            >
              New Project
            </Link>
          </div>
          <NotificationPanel />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Your Projects</h1>
            <p className="mt-1 text-sm text-slate-400">
              Open a project board or manage team members.
            </p>
          </div>
          <Link
            href="/dashboard/create"
            className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-500"
          >
            + Create Project
          </Link>
        </div>

        {loading ? (
          <p className="mt-8 text-sm text-slate-400">Loading projects...</p>
        ) : error ? (
          <p className="mt-8 text-sm text-rose-400">{error}</p>
        ) : projects.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
            <p className="text-sm text-slate-300">No projects found yet.</p>
            <Link
              href="/dashboard/create"
              className="mt-4 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
            >
              Create your first project
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <div
                key={project._id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900 p-5"
              >
                <div>
                  <h2 className="text-base font-semibold text-white">
                    {project.title}
                  </h2>
                  {project.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-400">
                      {project.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-800 pt-4 text-xs">
                  <Link
                    href={`/dashboard/projects/${project._id}`}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-500"
                  >
                    Open Board
                  </Link>
                  <Link
                    href={`/dashboard/projects/${project._id}/members`}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-700"
                  >
                    Members
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}