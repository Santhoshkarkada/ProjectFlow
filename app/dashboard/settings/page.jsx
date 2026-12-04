"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import NotificationPanel from "@/components/NotificationPanel";

const PREFERENCE_ITEMS = [
  {
    key: "taskAssigned",
    label: "Task Assignments",
    description: "Notify me when a task is assigned or reassigned to me.",
  },
  {
    key: "taskMentioned",
    label: "@Mentions in Comments",
    description: "Notify me when a teammate tags me in a task comment.",
  },
  {
    key: "taskStatusChanged",
    label: "Phase & Status Updates",
    description: "Notify me when tasks I own or follow move across phases.",
  },
  {
    key: "taskDeleted",
    label: "Task Deletions",
    description: "Notify me when a task is removed from a project board.",
  },
  {
    key: "deadlineReminders",
    label: "Due Soon & Overdue Alerts",
    description: "Highlight upcoming and overdue task deadlines.",
  },
];

export default function AccountSettingsPage() {
  const { data: session, status } = useSession();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [preferences, setPreferences] = useState({
    taskAssigned: true,
    taskMentioned: true,
    taskStatusChanged: true,
    taskDeleted: true,
    deadlineReminders: true,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "loading") return;

    async function loadSettings() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/settings", { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data?.message || "Could not load account settings.");
          return;
        }
        setName(data?.profile?.name || session?.user?.name || "");
        setEmail(data?.profile?.email || session?.user?.email || "");
        setEmailVerified(Boolean(data?.profile?.emailVerified));
        if (data?.preferences) {
          setPreferences((prev) => ({ ...prev, ...data.preferences }));
        }
      } catch {
        setError("Network error loading settings.");
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, [status, session?.user?.email, session?.user?.name]);

  function togglePreference(key) {
    setPreferences((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, preferences }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message || "Failed to save settings.");
        return;
      }
      setMessage("Preferences saved.");
    } catch {
      setError("Network error saving settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      style={{ width: "100%", maxWidth: "none", minHeight: "100vh" }}
      className="app-full-shell bg-[#090D16] text-slate-100"
    >
      <header className="border-b border-slate-800/90 bg-[#0F1624]/80 backdrop-blur">
        <div
          style={{
            padding: "16px clamp(16px, 2.5vw, 40px)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
          }}
        >
          <div className="flex flex-wrap items-center gap-6">
            <Link
              href="/dashboard"
              className="text-lg font-bold tracking-tight text-white"
            >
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
              Members & Workload
            </Link>
            <Link
              href="/dashboard/settings"
              className="text-sm font-semibold text-emerald-300"
            >
              Settings
            </Link>
          </div>
          <NotificationPanel />
        </div>
      </header>

      <main
        style={{
          padding: "clamp(16px, 2.5vw, 40px)",
          maxWidth: "820px",
          margin: "0 auto",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Account & Notification Settings
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Manage your profile identity and workspace alert preferences
            </p>
          </div>
          <Link
            href="/auth/forgot-password"
            className="rounded-xl border border-slate-700 bg-[#0F1624] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-emerald-500 hover:text-white"
          >
            Reset Password via OTP
          </Link>
        </div>

        {message && (
          <div className="mt-5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
            {message}
          </div>
        )}

        {error && (
          <div className="mt-5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        {loading ? (
          <p className="mt-8 text-sm text-slate-400">Loading settings...</p>
        ) : (
          <form onSubmit={handleSave} className="mt-6 space-y-6">
            <section className="rounded-2xl border border-slate-800 bg-[#0F1624]/75 p-6">
              <h2 className="text-base font-semibold text-white">Profile</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your display name"
                    className="mt-1.5 w-full rounded-xl border border-slate-800 bg-[#090D16] px-3.5 py-2 text-sm text-white outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Email Address
                  </label>
                  <div className="mt-1.5 flex items-center justify-between rounded-xl border border-slate-800 bg-[#090D16]/70 px-3.5 py-2 text-sm text-slate-400">
                    <span className="truncate">{email || "—"}</span>
                    <span
                      className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        emailVerified
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {emailVerified ? "Verified" : "Unverified"}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-800 bg-[#0F1624]/75 p-6">
              <h2 className="text-base font-semibold text-white">
                Notification Preferences
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Choose which workspace events you want alerted about
              </p>

              <div className="mt-4 divide-y divide-slate-800/80">
                {PREFERENCE_ITEMS.map((item) => {
                  const enabled = Boolean(preferences[item.key]);
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                    >
                      <div>
                        <p className="text-xs font-semibold text-white">
                          {item.label}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {item.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        onClick={() => togglePreference(item.key)}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                          enabled
                            ? "bg-emerald-600 text-white"
                            : "border border-slate-700 bg-[#090D16] text-slate-400"
                        }`}
                      >
                        {enabled ? "Enabled" : "Off"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}