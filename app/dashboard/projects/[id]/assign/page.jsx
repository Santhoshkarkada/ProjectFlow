"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import NotificationPanel from "@/components/NotificationPanel";
import { getRosterWithRoles } from "@/lib/projectPermissions";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const DAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) =>
  String(i).padStart(2, "0")
);
const QUICK_TIMES = ["09:00", "14:00", "18:00"];
const REMINDER_PRESETS = [10, 5, 2];

function toDateKey(year, month, day) {
  const m = String(month + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function getTodayKey() {
  const now = new Date();
  return toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

function addDaysToKey(daysToAdd) {
  const d = new Date();
  d.setDate(d.getDate() + daysToAdd);
  return toDateKey(d.getFullYear(), d.getMonth(), d.getDate());
}

function diffDaysFromToday(dateKey) {
  if (!dateKey) return "";
  const parts = dateKey.split("-");
  if (parts.length !== 3) return "";
  const target = new Date(
    Number(parts[0]),
    Number(parts[1]) - 1,
    Number(parts[2])
  );
  if (Number.isNaN(target.getTime())) return "";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return String(Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
}

function formatShortDateKey(dateKey) {
  if (!dateKey) return null;
  const parts = dateKey.split("-");
  if (parts.length !== 3) return dateKey;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (
    Number.isNaN(year) ||
    monthIdx < 0 ||
    monthIdx > 11 ||
    Number.isNaN(day)
  ) {
    return dateKey;
  }
  return `${day} ${MONTH_NAMES[monthIdx]} ${year}`;
}

function CompactCalendarPicker({
  deadlineDate,
  setDeadlineDate,
  deadlineTime,
  setDeadlineTime,
}) {
  const [activePopover, setActivePopover] = useState(null);
  const [daysInput, setDaysInput] = useState(() =>
    diffDaysFromToday(deadlineDate)
  );

  const initial = deadlineDate
    ? new Date(`${deadlineDate}T00:00:00`)
    : new Date();
  const baseDate = Number.isNaN(initial.getTime()) ? new Date() : initial;

  const [viewYear, setViewYear] = useState(baseDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(baseDate.getMonth());

  const [rawHour = "18", rawMinute = "00"] = (deadlineTime || "18:00").split(
    ":"
  );
  const selectedHour = HOURS.includes(rawHour) ? rawHour : "18";
  const selectedMinute = MINUTES.includes(rawMinute) ? rawMinute : "00";

  function syncMonthToKey(key) {
    if (!key) return;
    const ref = new Date(`${key}T00:00:00`);
    if (!Number.isNaN(ref.getTime())) {
      setViewYear(ref.getFullYear());
      setViewMonth(ref.getMonth());
    }
  }

  function applyDaysOffset(daysOffset) {
    const key = addDaysToKey(daysOffset);
    setDeadlineDate(key);
    setDaysInput(String(daysOffset));
    syncMonthToKey(key);
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  const todayKey = getTodayKey();
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className="relative flex min-w-0 items-center gap-2">
      <button
        type="button"
        onClick={() => {
          if (activePopover !== "date") {
            syncMonthToKey(deadlineDate || getTodayKey());
            setDaysInput(diffDaysFromToday(deadlineDate));
            setActivePopover("date");
          } else {
            setActivePopover(null);
          }
        }}
        className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition focus:outline-none ${
          activePopover === "date"
            ? "border-emerald-500 bg-[#090D16] text-white ring-1 ring-emerald-500/30"
            : "border-slate-700/90 bg-[#090D16] text-white hover:border-slate-600"
        }`}
      >
        <span className="shrink-0 text-xs text-emerald-400">📅</span>
        <span className="truncate font-medium">
          {deadlineDate ? formatShortDateKey(deadlineDate) : "Pick deadline"}
        </span>
      </button>

      <button
        type="button"
        onClick={() =>
          setActivePopover((prev) => (prev === "time" ? null : "time"))
        }
        className={`flex w-24 shrink-0 items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-xs transition focus:outline-none ${
          activePopover === "time"
            ? "border-emerald-500 bg-[#090D16] text-white ring-1 ring-emerald-500/30"
            : "border-slate-700/90 bg-[#090D16] text-white hover:border-slate-600"
        }`}
      >
        <span className="font-medium tabular-nums">
          {selectedHour}:{selectedMinute}
        </span>
        <span className="text-[11px] text-slate-400">🕒</span>
      </button>

      {activePopover === "date" && (
        <div
          style={{ width: "280px", borderRadius: "16px" }}
          className="absolute left-0 top-12 z-40 border border-slate-700 bg-[#0F1624] p-4 shadow-2xl"
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
              borderRadius: "12px",
            }}
            className="mb-3 border border-slate-800 bg-[#090D16] px-3 py-2"
          >
            <label
              htmlFor="days-from-today"
              className="text-xs font-medium text-slate-300"
            >
              In days
            </label>
            <input
              id="days-from-today"
              type="number"
              min="0"
              step="1"
              placeholder="0"
              value={daysInput}
              onChange={(e) => {
                const raw = e.target.value;
                setDaysInput(raw);
                if (raw.trim() === "") {
                  setDeadlineDate("");
                  return;
                }
                const parsed = Number(raw);
                if (!Number.isNaN(parsed) && Number.isInteger(parsed)) {
                  const key = addDaysToKey(parsed);
                  setDeadlineDate(key);
                  syncMonthToKey(key);
                }
              }}
              style={{ width: "80px", borderRadius: "10px" }}
              className="border border-slate-700 bg-[#0F1624] px-2 py-1 text-right text-xs font-semibold text-emerald-300 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div
            style={{ display: "flex", flexDirection: "row", gap: "6px" }}
            className="mb-3 text-[11px]"
          >
            <button
              type="button"
              onClick={() => {
                applyDaysOffset(0);
                setActivePopover(null);
              }}
              style={{ flex: 1, borderRadius: "10px" }}
              className="border border-emerald-500/30 bg-emerald-500/15 px-2 py-1.5 font-medium text-emerald-200 transition hover:bg-emerald-500/25"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => {
                applyDaysOffset(3);
                setActivePopover(null);
              }}
              style={{ flex: 1, borderRadius: "10px" }}
              className="border border-slate-800 bg-slate-800/70 px-2 py-1.5 font-medium text-slate-300 transition hover:border-slate-700 hover:bg-slate-800"
            >
              +3 days
            </button>
            <button
              type="button"
              onClick={() => {
                applyDaysOffset(7);
                setActivePopover(null);
              }}
              style={{ flex: 1, borderRadius: "10px" }}
              className="border border-slate-800 bg-slate-800/70 px-2 py-1.5 font-medium text-slate-300 transition hover:border-slate-700 hover:bg-slate-800"
            >
              +7 days
            </button>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
            className="mb-2.5"
          >
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              style={{ width: "28px", height: "28px", borderRadius: "10px" }}
              className="flex items-center justify-center border border-slate-800 bg-[#090D16] text-xs text-slate-300 transition hover:border-slate-700 hover:bg-slate-800 hover:text-white"
            >
              &lt;
            </button>
            <span className="text-xs font-semibold text-white">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              style={{ width: "28px", height: "28px", borderRadius: "10px" }}
              className="flex items-center justify-center border border-slate-800 bg-[#090D16] text-xs text-slate-300 transition hover:border-slate-700 hover:bg-slate-800 hover:text-white"
            >
              &gt;
            </button>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
              gap: "4px",
            }}
            className="mb-1 text-center text-[10px] font-semibold text-slate-400"
          >
            {DAY_LABELS.map((label) => (
              <div key={label} className="py-1">
                {label}
              </div>
            ))}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
              gap: "4px",
            }}
            className="text-center text-xs"
          >
            {cells.map((day, index) => {
              if (!day) {
                return (
                  <div
                    key={`empty-${index}`}
                    style={{ height: "28px" }}
                    className="w-full"
                  />
                );
              }
              const key = toDateKey(viewYear, viewMonth, day);
              const isSelected = deadlineDate === key;
              const isToday = todayKey === key;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setDeadlineDate(key);
                    setDaysInput(diffDaysFromToday(key));
                    setActivePopover(null);
                  }}
                  style={{ height: "28px", borderRadius: "10px" }}
                  className={`flex w-full items-center justify-center text-xs font-medium tabular-nums transition ${
                    isSelected
                      ? "bg-emerald-600 font-semibold text-white"
                      : isToday
                      ? "border border-emerald-400/60 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                      : "text-slate-200 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
            className="mt-3 border-t border-slate-800 pt-3 text-xs"
          >
            <button
              type="button"
              onClick={() => {
                setDeadlineDate("");
                setDaysInput("");
                setActivePopover(null);
              }}
              style={{ borderRadius: "10px" }}
              className="border border-slate-700/80 bg-[#090D16] px-3 py-1.5 font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setActivePopover(null)}
              style={{ borderRadius: "10px" }}
              className="bg-emerald-600 px-3.5 py-1.5 font-medium text-white transition hover:bg-emerald-500"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {activePopover === "time" && (
        <div
          style={{
            width: "300px",
            borderRadius: "16px",
            colorScheme: "dark",
          }}
          className="absolute right-0 top-12 z-40 border border-slate-700 bg-[#0F1624] p-4 shadow-2xl"
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
            }}
            className="mb-3"
          >
            <span className="text-xs font-semibold text-white">Time</span>
            <span
              style={{ borderRadius: "10px" }}
              className="border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-emerald-300"
            >
              {selectedHour}:{selectedMinute}
            </span>
          </div>

          <div
            style={{ display: "flex", flexDirection: "row", gap: "6px" }}
            className="mb-3 text-[11px]"
          >
            {QUICK_TIMES.map((qt) => (
              <button
                key={qt}
                type="button"
                onClick={() => setDeadlineTime(qt)}
                style={{ flex: 1, borderRadius: "10px" }}
                className={`border px-2 py-1.5 text-center font-medium tabular-nums transition ${
                  deadlineTime === qt
                    ? "border-emerald-500 bg-emerald-600 text-white"
                    : "border-slate-800 bg-[#090D16] text-slate-300 hover:border-slate-700 hover:bg-slate-800"
                }`}
              >
                {qt}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", flexDirection: "row", gap: "10px" }}>
            <div
              style={{
                flex: 1,
                height: "124px",
                overflowY: "auto",
                borderRadius: "12px",
              }}
              className="space-y-1 border border-slate-800 bg-[#090D16] p-1.5"
            >
              {HOURS.map((hr) => (
                <button
                  key={hr}
                  type="button"
                  onClick={() => setDeadlineTime(`${hr}:${selectedMinute}`)}
                  style={{ borderRadius: "10px" }}
                  className={`block w-full py-1 text-center text-xs font-medium tabular-nums transition ${
                    selectedHour === hr
                      ? "bg-emerald-600 font-semibold text-white"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  {hr}
                </button>
              ))}
            </div>

            <div
              style={{
                flex: 1,
                height: "124px",
                overflowY: "auto",
                borderRadius: "12px",
              }}
              className="space-y-1 border border-slate-800 bg-[#090D16] p-1.5"
            >
              {MINUTES.map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setDeadlineTime(`${selectedHour}:${min}`)}
                  style={{ borderRadius: "10px" }}
                  className={`block w-full py-1 text-center text-xs font-medium tabular-nums transition ${
                    selectedMinute === min
                      ? "bg-emerald-600 font-semibold text-white"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  {min}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
            className="mt-3.5 border-t border-slate-800 pt-3 text-xs"
          >
            <button
              type="button"
              onClick={() => setDeadlineTime("18:00")}
              style={{ borderRadius: "10px" }}
              className="border border-slate-700/80 bg-[#090D16] px-3 py-1.5 font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setActivePopover(null)}
              style={{ borderRadius: "10px" }}
              className="bg-emerald-600 px-3.5 py-1.5 font-medium text-white transition hover:bg-emerald-500"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AssignTaskPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const projectId = params?.id;
  const preselectedAssignee = (searchParams?.get("assignTo") || "")
    .toLowerCase()
    .trim();

  const { data: session } = useSession();
  const currentUserEmail = (session?.user?.email || "").toLowerCase().trim();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("To Do");
  const [priority, setPriority] = useState("Medium");
  const [assignedTo, setAssignedTo] = useState("");
  const [deadlineDate, setDeadlineDate] = useState("");
  const [deadlineTime, setDeadlineTime] = useState("18:00");
  const [reminderDays, setReminderDays] = useState([10, 5, 2]);
  const [customReminderInput, setCustomReminderInput] = useState("");
  const [draftSubtasks, setDraftSubtasks] = useState([]);
  const [newSubtaskDraft, setNewSubtaskDraft] = useState("");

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
        setError(data.message || "Failed to load project");
      } else {
        const loaded = data.project || data;
        setProject(loaded);
        const cols =
          Array.isArray(loaded.steps) && loaded.steps.length > 0
            ? loaded.steps
            : ["To Do", "In Progress", "Done"];
        setStatus((prev) => (cols.includes(prev) ? prev : cols[0]));
      }
    } catch {
      setError("Failed to load project");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const roster = useMemo(() => getRosterWithRoles(project), [project]);

  const currentUserRole = useMemo(() => {
    const found = roster.find((r) => r.email === currentUserEmail);
    return found?.role || "employee";
  }, [roster, currentUserEmail]);

  const isOwnerOrCoOwner =
    currentUserRole === "owner" || currentUserRole === "co-owner";
  const isAdmin = currentUserRole === "admin";
  const canAssign = isOwnerOrCoOwner || isAdmin;

  const assignableMembers = useMemo(() => {
    if (isOwnerOrCoOwner) return roster;
    if (isAdmin) return roster.filter((r) => r.role === "employee");
    return [];
  }, [roster, isOwnerOrCoOwner, isAdmin]);

  useEffect(() => {
    if (!preselectedAssignee) return;
    const allowed = assignableMembers.some(
      (m) => m.email === preselectedAssignee
    );
    if (allowed) {
      setAssignedTo(preselectedAssignee);
    }
  }, [preselectedAssignee, assignableMembers]);

  const columns =
    Array.isArray(project?.steps) && project.steps.length > 0
      ? project.steps
      : ["To Do", "In Progress", "Done"];

  function toggleReminderPreset(day) {
    setReminderDays((prev) =>
      prev.includes(day)
        ? prev.filter((d) => d !== day)
        : [...prev, day].sort((a, b) => b - a)
    );
  }

  function addCustomReminderDay() {
    const parsed = Number(customReminderInput);
    if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 365) return;
    setReminderDays((prev) =>
      prev.includes(parsed) ? prev : [...prev, parsed].sort((a, b) => b - a)
    );
    setCustomReminderInput("");
  }

  function addDraftSubtask() {
    const trimmed = newSubtaskDraft.trim();
    if (!trimmed) return;
    setDraftSubtasks((prev) => [...prev, { title: trimmed, completed: false }]);
    setNewSubtaskDraft("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim() || !projectId || !canAssign) return;

    const deadline = deadlineDate
      ? new Date(`${deadlineDate}T${deadlineTime || "18:00"}`).toISOString()
      : null;

    const pendingSubtasks = newSubtaskDraft.trim()
      ? [...draftSubtasks, { title: newSubtaskDraft.trim(), completed: false }]
      : draftSubtasks;

    setSubmitting(true);
    setError("");

    try {
      const res = await fetch(`/api/projects/${projectId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          status,
          priority,
          assignedTo: assignedTo.trim(),
          deadline,
          reminderDays: deadline ? reminderDays : [],
          subtasks: pendingSubtasks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to assign task");
        setSubmitting(false);
      } else {
        router.push(`/dashboard/projects/${projectId}`);
      }
    } catch {
      setError("Failed to assign task");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100">
      <header className="border-b border-slate-800 bg-[#0F1624]/80 px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="text-lg font-bold text-white">
              ProjectFlow
            </Link>
            <Link
              href={`/dashboard/projects/${projectId}`}
              className="text-sm text-slate-300 hover:text-white"
            >
              ← Back to Board
            </Link>
          </div>
          <NotificationPanel />
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        {loading ? (
          <p className="text-sm text-slate-400">Loading project...</p>
        ) : error && !project ? (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
            {error}
          </div>
        ) : !canAssign ? (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
            Your role ({currentUserRole}) does not have permission to assign tasks
            in this project.
          </div>
        ) : (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-white">
                  Assign Task — {project?.title || "Project"}
                </h1>
                <p className="mt-1 text-xs text-slate-400">
                  Create and assign a new task on a dedicated page
                </p>
              </div>
              <Link
                href={`/dashboard/projects/${projectId}`}
                className="rounded-xl border border-slate-700 bg-[#0F1624] px-3.5 py-2 text-xs font-medium text-slate-200 hover:text-white"
              >
                Cancel
              </Link>
            </div>

            {error && (
              <p className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
                {error}
              </p>
            )}

            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-2xl border border-slate-800 bg-[#0F1624] p-5"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Task Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter task title..."
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#090D16] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Assign To
                  </label>
                  <select
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#090D16] px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="">Unassigned</option>
                    {assignableMembers.map((m) => (
                      <option key={m.email} value={m.email}>
                        {m.email} ({m.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Deadline
                  </label>
                  <CompactCalendarPicker
                    deadlineDate={deadlineDate}
                    setDeadlineDate={setDeadlineDate}
                    deadlineTime={deadlineTime}
                    setDeadlineTime={setDeadlineTime}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#090D16] px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="Low">Low Priority</option>
                    <option value="Medium">Medium Priority</option>
                    <option value="High">High Priority</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Stage
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-[#090D16] px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {columns.map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Description / Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="Optional details or instructions..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#090D16] px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#090D16]/70 p-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-slate-300">
                    Checklist items:
                  </span>
                  <input
                    type="text"
                    placeholder="Add subtask step..."
                    value={newSubtaskDraft}
                    onChange={(e) => setNewSubtaskDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addDraftSubtask();
                      }
                    }}
                    className="w-56 rounded-lg border border-slate-700 bg-[#0F1624] px-2.5 py-1 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addDraftSubtask}
                    className="rounded-lg border border-slate-700 bg-[#0F1624] px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-emerald-500 hover:text-white"
                  >
                    + Step
                  </button>
                </div>

                {draftSubtasks.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {draftSubtasks.map((st, idx) => (
                      <span
                        key={`${st.title}-${idx}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0F1624] px-2.5 py-1 text-[11px] text-slate-200"
                      >
                        {st.title}
                        <button
                          type="button"
                          onClick={() =>
                            setDraftSubtasks((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="text-slate-400 hover:text-rose-300"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#090D16]/90 px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-slate-300">
                    Email reminders:
                  </span>
                  {REMINDER_PRESETS.map((day) => {
                    const active = reminderDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleReminderPreset(day)}
                        className={`rounded-xl border px-3 py-1 text-xs font-medium transition ${
                          active
                            ? "border-emerald-500 bg-emerald-600 text-white"
                            : "border-slate-700/80 bg-[#0F1624] text-slate-300 hover:border-slate-600 hover:text-white"
                        }`}
                      >
                        {day}d before
                      </button>
                    );
                  })}
                  {reminderDays
                    .filter((d) => !REMINDER_PRESETS.includes(d))
                    .map((customDay) => (
                      <button
                        key={customDay}
                        type="button"
                        onClick={() =>
                          setReminderDays((prev) =>
                            prev.filter((d) => d !== customDay)
                          )
                        }
                        className="rounded-xl border border-emerald-500 bg-emerald-600/90 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-rose-600"
                      >
                        {customDay}d before ×
                      </button>
                    ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="365"
                    placeholder="Custom days"
                    value={customReminderInput}
                    onChange={(e) => setCustomReminderInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomReminderDay();
                      }
                    }}
                    className="w-28 rounded-xl border border-slate-700 bg-[#0F1624] px-2.5 py-1 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addCustomReminderDay}
                    className="rounded-xl border border-slate-700 bg-[#0F1624] px-3 py-1 text-xs font-medium text-slate-200 hover:border-emerald-600 hover:text-white"
                  >
                    + Add
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Link
                  href={`/dashboard/projects/${projectId}`}
                  className="rounded-xl border border-slate-700 bg-[#090D16] px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50"
                >
                  {submitting ? "Assigning..." : "Assign Task"}
                </button>
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  );
}