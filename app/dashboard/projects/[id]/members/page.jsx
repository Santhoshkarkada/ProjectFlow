"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import NotificationPanel from "@/components/NotificationPanel";
import { getRosterWithRoles, normalizeRole } from "@/lib/projectPermissions";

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

export default function ProjectMembersPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.id;
  const { data: session } = useSession();
  const currentUserEmail = (session?.user?.email || "").toLowerCase().trim();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("employee");
  const [savingInvite, setSavingInvite] = useState(false);
  const [updatingEmail, setUpdatingEmail] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const loadProject = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to load project members");
      } else {
        setProject(data.project || data);
      }
    } catch {
      setError("Failed to load project members");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const roster = useMemo(() => getRosterWithRoles(project), [project]);

  const currentUserRole = useMemo(() => {
    const found = roster.find((m) => m.email === currentUserEmail);
    return found?.role || "employee";
  }, [roster, currentUserEmail]);

  const isOwnerOrCoOwner =
    currentUserRole === "owner" || currentUserRole === "co-owner";
  const isAdmin = currentUserRole === "admin";
  const canAssignTasks = isOwnerOrCoOwner || isAdmin;

  const filteredRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    return roster.filter((m) => {
      if (roleFilter !== "all" && m.role !== roleFilter) return false;
      if (q && !m.email.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [roster, search, roleFilter]);

  async function handleAddOrUpdateMember(e) {
    e.preventDefault();
    const clean = inviteEmail.toLowerCase().trim();
    if (!clean || !isOwnerOrCoOwner) return;

    setSavingInvite(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/projects/${projectId}/members`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: clean, role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to add member");
      } else {
        if (data.project) setProject(data.project);
        setInviteEmail("");
        setInviteRole("employee");
        setNotice(`Saved ${clean} as ${inviteRole}.`);
      }
    } catch {
      setError("Failed to add member");
    } finally {
      setSavingInvite(false);
    }
  }

  async function handleRoleChange(memberEmail, nextRole) {
    if (!isOwnerOrCoOwner) return;
    setUpdatingEmail(memberEmail);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/projects/${projectId}/members`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: memberEmail, role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to update role");
      } else {
        if (data.project) setProject(data.project);
        setNotice(`Updated ${memberEmail} to ${nextRole}.`);
      }
    } catch {
      setError("Failed to update role");
    } finally {
      setUpdatingEmail("");
    }
  }

  function handleAssignToMember(member) {
    if (!canAssignTasks) return;
    if (isAdmin && member.role !== "employee") return;
    router.push(
      `/dashboard/projects/${projectId}?assignTo=${encodeURIComponent(
        member.email
      )}`
    );
  }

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
              className="text-sm text-slate-300 hover:text-white"
            >
              Projects
            </Link>
            <Link
              href="/dashboard/members"
              className="text-sm text-slate-300 hover:text-white"
            >
              All Members
            </Link>
          </div>
          <NotificationPanel />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {loading ? (
          <p className="text-sm text-slate-400">Loading members...</p>
        ) : error && !project ? (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
            {error}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold text-white">
                    {project?.title || "Project"} — Members
                  </h1>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${getRoleBadgeStyle(
                      currentUserRole
                    )}`}
                  >
                    Your Role: {currentUserRole}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {roster.length} member{roster.length === 1 ? "" : "s"} in
                  this project
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <Link
                  href={`/dashboard/projects/${projectId}`}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
                >
                  ← Back to Board
                </Link>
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

            {/* Add / Invite Member Form (Owner & Co-Owner) */}
            {isOwnerOrCoOwner && (
              <form
                onSubmit={handleAddOrUpdateMember}
                className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-4"
              >
                <h2 className="mb-3 text-sm font-semibold text-white">
                  Add or Set Member Role
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="email"
                    required
                    placeholder="teammate@example.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="min-w-[240px] flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="employee">employee</option>
                    <option value="admin">admin</option>
                    <option value="co-owner">co-owner</option>
                  </select>
                  <button
                    type="submit"
                    disabled={savingInvite}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
                  >
                    {savingInvite ? "Saving..." : "Save Member"}
                  </button>
                </div>
              </form>
            )}

            {/* Filter & Search */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {["all", "owner", "co-owner", "admin", "employee"].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`rounded-xl border px-3 py-1.5 font-medium capitalize transition ${
                      roleFilter === r
                        ? "border-indigo-500 bg-indigo-600 text-white"
                        : "border-slate-700/80 bg-slate-950 text-slate-300 hover:border-slate-600 hover:text-white"
                    }`}
                  >
                    {r === "all" ? "All Roles" : r}
                  </button>
                ))}
              </div>

              <input
                type="text"
                placeholder="Search member email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-60 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {/* Project Roster Table/Cards */}
            <div className="mt-6 space-y-3">
              {filteredRoster.length === 0 ? (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-center text-sm text-slate-400">
                  No matching members found.
                </div>
              ) : (
                filteredRoster.map((member) => {
                  const canAssignThisMember =
                    isOwnerOrCoOwner ||
                    (isAdmin && member.role === "employee");

                  return (
                    <div
                      key={member.email}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-3.5"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-sm font-medium text-white">
                          {member.email}
                        </span>
                        {member.email === currentUserEmail && (
                          <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-[11px] text-indigo-300">
                            You
                          </span>
                        )}
                        <span
                          className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${getRoleBadgeStyle(
                            member.role
                          )}`}
                        >
                          {member.role}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        {isOwnerOrCoOwner && !member.isOwner && (
                          <select
                            disabled={updatingEmail === member.email}
                            value={normalizeRole(member.role)}
                            onChange={(e) =>
                              handleRoleChange(member.email, e.target.value)
                            }
                            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                          >
                            <option value="employee">employee</option>
                            <option value="admin">admin</option>
                            <option value="co-owner">co-owner</option>
                          </select>
                        )}

                        {canAssignThisMember && (
                          <button
                            type="button"
                            onClick={() => handleAssignToMember(member)}
                            className="rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-200 transition hover:bg-indigo-600 hover:text-white"
                          >
                            Assign Task
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}