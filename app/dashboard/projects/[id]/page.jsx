"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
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
const PRIORITY_RANK = { High: 3, Medium: 2, Low: 1 };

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
  const diffMs = target.getTime() - today.getTime();
  return String(Math.round(diffMs / (1000 * 60 * 60 * 24)));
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

function toDateAndTimeParts(isoOrDate) {
  if (!isoOrDate) return { dateKey: "", timeKey: "18:00" };
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return { dateKey: "", timeKey: "18:00" };
  return {
    dateKey: toDateKey(d.getFullYear(), d.getMonth(), d.getDate()),
    timeKey: `${String(d.getHours()).padStart(2, "0")}:${String(
      d.getMinutes()
    ).padStart(2, "0")}`,
  };
}

function formatDeadline(deadline) {
  if (!deadline) return null;
  const d = new Date(deadline);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isCompletedStage(stageName) {
  return /^(done|completed|complete|closed)$/i.test((stageName || "").trim());
}

function getPriorityStyle(priority) {
  switch (priority) {
    case "High":
      return "border-rose-500/40 bg-rose-500/15 text-rose-300";
    case "Low":
      return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
    default:
      return "border-amber-500/40 bg-amber-500/15 text-amber-300";
  }
}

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

function csvEscape(val) {
  const s = String(val ?? "");
  return `"${s.replace(/"/g, '""')}"`;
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
  for (let i = 0; i < firstWeekday; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(d);
  }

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
            ? "border-indigo-500 bg-slate-950 text-white ring-1 ring-indigo-500/30"
            : "border-slate-700/90 bg-slate-950 text-white hover:border-slate-600"
        }`}
      >
        <span className="shrink-0 text-xs text-indigo-400">📅</span>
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
            ? "border-indigo-500 bg-slate-950 text-white ring-1 ring-indigo-500/30"
            : "border-slate-700/90 bg-slate-950 text-white hover:border-slate-600"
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
          className="absolute left-0 top-12 z-40 border border-slate-700 bg-slate-900 p-4 shadow-2xl"
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
              borderRadius: "12px",
            }}
            className="mb-3 border border-slate-800 bg-slate-950 px-3 py-2"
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
              className="border border-slate-700 bg-slate-900 px-2 py-1 text-right text-xs font-semibold text-indigo-300 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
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
              className="border border-indigo-500/30 bg-indigo-500/15 px-2 py-1.5 font-medium text-indigo-200 transition hover:bg-indigo-500/25"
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
              className="flex items-center justify-center border border-slate-800 bg-slate-950 text-xs text-slate-300 transition hover:border-slate-700 hover:bg-slate-800 hover:text-white"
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
              className="flex items-center justify-center border border-slate-800 bg-slate-950 text-xs text-slate-300 transition hover:border-slate-700 hover:bg-slate-800 hover:text-white"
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
                      ? "bg-indigo-600 font-semibold text-white"
                      : isToday
                      ? "border border-indigo-400/60 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25"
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
              className="border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setActivePopover(null)}
              style={{ borderRadius: "10px" }}
              className="bg-indigo-600 px-3.5 py-1.5 font-medium text-white transition hover:bg-indigo-500"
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
          className="absolute right-0 top-12 z-40 border border-slate-700 bg-slate-900 p-4 shadow-2xl"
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
              className="border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-indigo-300"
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
                    ? "border-indigo-500 bg-indigo-600 text-white"
                    : "border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700 hover:bg-slate-800"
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
              className="space-y-1 border border-slate-800 bg-slate-950 p-1.5"
            >
              {HOURS.map((hr) => (
                <button
                  key={hr}
                  type="button"
                  onClick={() => setDeadlineTime(`${hr}:${selectedMinute}`)}
                  style={{ borderRadius: "10px" }}
                  className={`block w-full py-1 text-center text-xs font-medium tabular-nums transition ${
                    selectedHour === hr
                      ? "bg-indigo-600 font-semibold text-white"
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
              className="space-y-1 border border-slate-800 bg-slate-950 p-1.5"
            >
              {MINUTES.map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setDeadlineTime(`${selectedHour}:${min}`)}
                  style={{ borderRadius: "10px" }}
                  className={`block w-full py-1 text-center text-xs font-medium tabular-nums transition ${
                    selectedMinute === min
                      ? "bg-indigo-600 font-semibold text-white"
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
              className="border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setActivePopover(null)}
              style={{ borderRadius: "10px" }}
              className="bg-indigo-600 px-3.5 py-1.5 font-medium text-white transition hover:bg-indigo-500"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProjectBoardPage() {
  const params = useParams();
  const projectId = params?.id;

  const { data: session } = useSession();
  const currentUserEmail = (session?.user?.email || "").toLowerCase().trim();
  const searchInputRef = useRef(null);

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [bannerNotice, setBannerNotice] = useState("");
  const [checkingReminders, setCheckingReminders] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [compactView, setCompactView] = useState(false);

  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPriority, setEditPriority] = useState("Medium");
  const [editDeadlineDate, setEditDeadlineDate] = useState("");
  const [editDeadlineTime, setEditDeadlineTime] = useState("18:00");
  const [editReminderDays, setEditReminderDays] = useState([10, 5, 2]);
  const [savingTaskId, setSavingTaskId] = useState(null);
  const [deletingTaskId, setDeletingTaskId] = useState(null);

  const [openSubtasksTaskId, setOpenSubtasksTaskId] = useState(null);
  const [newSubtaskText, setNewSubtaskText] = useState("");
  const [openCommentsTaskId, setOpenCommentsTaskId] = useState(null);
  const [newCommentText, setNewCommentText] = useState("");
  const [postingCommentTaskId, setPostingCommentTaskId] = useState(null);

  useEffect(() => {
    function handleShortcut(e) {
      const tag = e.target?.tagName?.toLowerCase();
      if (
        e.key === "/" &&
        tag !== "input" &&
        tag !== "textarea" &&
        tag !== "select"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const loadBoardData = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError("");
    try {
      const [projRes, tasksRes] = await Promise.all([
        fetch(`/api/projects/${projectId}`, { cache: "no-store" }),
        fetch(`/api/projects/${projectId}/tasks`, { cache: "no-store" }),
      ]);

      const projData = await projRes.json();
      if (!projRes.ok) {
        setError(projData.message || "Failed to load project");
        setLoading(false);
        return;
      }

      const loadedProject = projData.project || projData;
      setProject(loadedProject);

      if (tasksRes.ok) {
        const tasksData = await tasksRes.json();
        setTasks(tasksData.tasks || []);
      }
    } catch {
      setError("Failed to load board");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadBoardData();
  }, [loadBoardData]);

  const roster = useMemo(() => getRosterWithRoles(project), [project]);

  const currentUserRole = useMemo(() => {
    const found = roster.find((r) => r.email === currentUserEmail);
    return found?.role || "employee";
  }, [roster, currentUserEmail]);

  const isOwnerOrCoOwner =
    currentUserRole === "owner" || currentUserRole === "co-owner";
  const isAdmin = currentUserRole === "admin";
  const canCreateOrEditTasks = isOwnerOrCoOwner || isAdmin;

  const assignableMembers = useMemo(() => {
    if (isOwnerOrCoOwner) {
      return roster;
    }
    if (isAdmin) {
      return roster.filter((r) => r.role === "employee");
    }
    return [];
  }, [roster, isOwnerOrCoOwner, isAdmin]);

  const columns =
    Array.isArray(project?.steps) && project.steps.length > 0
      ? project.steps
      : ["To Do", "In Progress", "Done"];

  const stats = useMemo(() => {
    const now = Date.now();
    const soonLimit = now + 48 * 60 * 60 * 1000;
    const total = tasks.length;
    let completed = 0;
    let overdue = 0;
    let dueSoon = 0;
    let unassigned = 0;

    for (const t of tasks) {
      const done = isCompletedStage(t.status || columns[0]);
      if (done) completed += 1;
      if (!t.assignedTo) unassigned += 1;
      if (t.deadline && !done) {
        const ts = new Date(t.deadline).getTime();
        if (!Number.isNaN(ts)) {
          if (ts < now) overdue += 1;
          else if (ts <= soonLimit) dueSoon += 1;
        }
      }
    }

    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, overdue, dueSoon, unassigned, pct };
  }, [tasks, columns]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = new Date();

    const list = tasks.filter((task) => {
      if (
        priorityFilter !== "all" &&
        (task.priority || "Medium") !== priorityFilter
      ) {
        return false;
      }
      if (filterMode === "mine") {
        if (
          !currentUserEmail ||
          (task.assignedTo || "").toLowerCase() !== currentUserEmail
        ) {
          return false;
        }
      } else if (filterMode === "unassigned") {
        if (task.assignedTo) return false;
      } else if (filterMode === "overdue") {
        const isOver =
          task.deadline &&
          !Number.isNaN(new Date(task.deadline).getTime()) &&
          new Date(task.deadline) < now &&
          !isCompletedStage(task.status);
        if (!isOver) return false;
      }
      if (q) {
        const hay = `${task.title || ""} ${task.description || ""} ${
          task.assignedTo || ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "priority") {
        return (
          (PRIORITY_RANK[b.priority] || 2) - (PRIORITY_RANK[a.priority] || 2)
        );
      }
      if (sortBy === "deadline") {
        const ta = a.deadline ? new Date(a.deadline).getTime() : Infinity;
        const tb = b.deadline ? new Date(b.deadline).getTime() : Infinity;
        return ta - tb;
      }
      return (
        new Date(b.createdAt || 0).getTime() -
        new Date(a.createdAt || 0).getTime()
      );
    });
  }, [
    tasks,
    searchQuery,
    filterMode,
    priorityFilter,
    currentUserEmail,
    sortBy,
  ]);

  function startInlineEdit(task) {
    const parts = toDateAndTimeParts(task.deadline);
    setEditingTaskId(task._id);
    setEditTitle(task.title || "");
    setEditDescription(task.description || "");
    setEditPriority(task.priority || "Medium");
    setEditDeadlineDate(parts.dateKey);
    setEditDeadlineTime(parts.timeKey);
    setEditReminderDays(
      Array.isArray(task.reminderDays) ? [...task.reminderDays] : [10, 5, 2]
    );
  }

  function toggleEditReminder(day) {
    setEditReminderDays((prev) =>
      prev.includes(day)
        ? prev.filter((d) => d !== day)
        : [...prev, day].sort((a, b) => b - a)
    );
  }

  function handleExportCsv() {
    const headers = [
      "Title",
      "Status",
      "Priority",
      "Assigned To",
      "Deadline",
      "Reminder Days",
      "Subtasks Done",
      "Comments",
      "Description",
    ];
    const rows = filteredTasks.map((t) => {
      const subs = Array.isArray(t.subtasks) ? t.subtasks : [];
      const doneSubs = subs.filter((s) => s.completed).length;
      return [
        csvEscape(t.title),
        csvEscape(t.status),
        csvEscape(t.priority),
        csvEscape(t.assignedTo),
        csvEscape(t.deadline ? new Date(t.deadline).toISOString() : ""),
        csvEscape((t.reminderDays || []).join("|")),
        csvEscape(`${doneSubs}/${subs.length}`),
        csvEscape((t.comments || []).length),
        csvEscape(t.description),
      ].join(",");
    });

    const blob = new Blob([[headers.join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(project?.title || "projectflow")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}-tasks.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleTaskUpdate(taskId, updates) {
    setError("");
    try {
      const res = await fetch(`/api/projects/${projectId}/tasks`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, ...updates }),
      });
      const data = await res.json();
      if (res.ok && data.task) {
        setTasks((prev) =>
          prev.map((t) => (t._id === taskId ? data.task : t))
        );
        return data.task;
      }
      setError(data.message || "Failed to update task");
      return null;
    } catch {
      setError("Failed to update task");
      return null;
    }
  }

  async function handleSaveInlineEdit(taskId) {
    if (!editTitle.trim()) return;
    setSavingTaskId(taskId);
    const deadline = editDeadlineDate
      ? new Date(
          `${editDeadlineDate}T${editDeadlineTime || "18:00"}`
        ).toISOString()
      : null;

    const updated = await handleTaskUpdate(taskId, {
      title: editTitle.trim(),
      description: editDescription.trim(),
      priority: editPriority,
      deadline,
      reminderDays: deadline ? editReminderDays : [],
    });
    setSavingTaskId(null);
    if (updated) {
      setEditingTaskId(null);
    }
  }

  async function handleToggleSubtask(task, index) {
    const current = Array.isArray(task.subtasks) ? task.subtasks : [];
    const next = current.map((s, idx) =>
      idx === index ? { title: s.title, completed: !s.completed } : s
    );
    await handleTaskUpdate(task._id, { subtasks: next });
  }

  async function handleAddSubtaskToTask(task) {
    const trimmed = newSubtaskText.trim();
    if (!trimmed) return;
    const current = Array.isArray(task.subtasks) ? task.subtasks : [];
    const next = [...current, { title: trimmed, completed: false }];
    setNewSubtaskText("");
    await handleTaskUpdate(task._id, { subtasks: next });
  }

  async function handleAddComment(taskId) {
    const trimmed = newCommentText.trim();
    if (!trimmed) return;
    setPostingCommentTaskId(taskId);
    const updated = await handleTaskUpdate(taskId, { commentText: trimmed });
    setPostingCommentTaskId(null);
    if (updated) {
      setNewCommentText("");
    }
  }

  async function handleDeleteTask(taskId) {
    if (!taskId || !projectId) return;
    setDeletingTaskId(taskId);
    setError("");
    try {
      const res = await fetch(
        `/api/projects/${projectId}/tasks?taskId=${encodeURIComponent(taskId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to delete task");
      } else {
        setTasks((prev) => prev.filter((t) => t._id !== taskId));
        if (editingTaskId === taskId) {
          setEditingTaskId(null);
        }
      }
    } catch {
      setError("Failed to delete task");
    } finally {
      setDeletingTaskId(null);
    }
  }

  async function handleCheckRemindersNow() {
    if (!projectId) return;
    setCheckingReminders(true);
    setError("");
    setBannerNotice("");
    try {
      const res = await fetch(`/api/projects/${projectId}/reminders`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Failed to check reminders");
      } else {
        if (Array.isArray(data.tasks)) {
          setTasks(data.tasks);
        }
        const failText =
          data.failedCount > 0 ? ` (${data.failedCount} failed)` : "";
        setBannerNotice(
          `Reminder check complete: ${data.remindersSent} sent${failText}.`
        );
      }
    } catch {
      setError("Failed to check reminders");
    } finally {
      setCheckingReminders(false);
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
              className="text-sm text-slate-300 hover:text-white"
            >
              All Members
            </Link>
          </div>
          <NotificationPanel />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {loading ? (
          <p className="text-sm text-slate-400">Loading tasks...</p>
        ) : error && !project ? (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
            {error}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-[240px] flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold text-white">
                    {project?.title || "Board"} — Tasks
                  </h1>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${getRoleBadgeStyle(
                      currentUserRole
                    )}`}
                  >
                    Your Role: {currentUserRole}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  {stats.total} task{stats.total === 1 ? "" : "s"} •{" "}
                  {roster.length} member{roster.length === 1 ? "" : "s"} •{" "}
                  {stats.completed}/{stats.total} completed ({stats.pct}%)
                </p>
                <div className="mt-2.5 h-2 w-full max-w-sm overflow-hidden rounded-full bg-slate-800">
                  <div
                    style={{ width: `${stats.pct}%` }}
                    className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href={`/dashboard/projects/${projectId}/members`}
                  className="rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 py-2 text-sm font-medium text-indigo-300 transition hover:bg-indigo-500/20"
                >
                  Members ({roster.length})
                </Link>

                <Link
                  href={`/dashboard/audit-log?projectId=${projectId}`}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-indigo-500/60 hover:text-white"
                >
                  Audit Log
                </Link>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:text-white"
                >
                  Export CSV
                </button>

                <button
                  type="button"
                  onClick={handleCheckRemindersNow}
                  disabled={checkingReminders}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-indigo-500/60 hover:text-white disabled:opacity-50"
                >
                  {checkingReminders ? "Checking..." : "Check Reminders Now"}
                </button>

                {canCreateOrEditTasks && (
                  <Link
                    href={`/dashboard/projects/${projectId}/assign`}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
                  >
                    + Assign Task
                  </Link>
                )}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 px-3.5 py-2.5">
                <span className="text-rose-300/80">Overdue</span>
                <p className="mt-0.5 text-base font-bold text-rose-300">
                  {stats.overdue}
                </p>
              </div>
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 px-3.5 py-2.5">
                <span className="text-amber-300/80">Due Soon (48h)</span>
                <p className="mt-0.5 text-base font-bold text-amber-300">
                  {stats.dueSoon}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2.5">
                <span className="text-slate-400">Unassigned</span>
                <p className="mt-0.5 text-base font-bold text-slate-200">
                  {stats.unassigned}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3.5 py-2.5">
                <span className="text-emerald-300/80">Completed</span>
                <p className="mt-0.5 text-base font-bold text-emerald-300">
                  {stats.completed}
                </p>
              </div>
            </div>

            {bannerNotice && (
              <p className="mt-4 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-xs text-indigo-200">
                {bannerNotice}
              </p>
            )}

            {error && (
              <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
                {error}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: "all", label: "All Tasks" },
                  { id: "mine", label: "My Tasks" },
                  { id: "unassigned", label: "Unassigned" },
                  { id: "overdue", label: "Overdue" },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setFilterMode(chip.id)}
                    className={`rounded-xl border px-3 py-1.5 font-medium transition ${
                      filterMode === chip.id
                        ? "border-indigo-500 bg-indigo-600 text-white"
                        : "border-slate-700/80 bg-slate-950 text-slate-300 hover:border-slate-600 hover:text-white"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}

                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-medium text-slate-200 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="all">All Priorities</option>
                  <option value="High">High Only</option>
                  <option value="Medium">Medium Only</option>
                  <option value="Low">Low Only</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-medium text-slate-200 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="newest">Sort: Newest</option>
                  <option value="deadline">Sort: Deadline Soonest</option>
                  <option value="priority">Sort: Priority (High → Low)</option>
                </select>

                <button
                  type="button"
                  onClick={() => setCompactView((v) => !v)}
                  className="rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-medium text-slate-300 hover:border-slate-600 hover:text-white"
                >
                  {compactView ? "Detailed Cards" : "Compact Cards"}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search title, notes, or email (/)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-64 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                {(searchQuery ||
                  filterMode !== "all" ||
                  priorityFilter !== "all" ||
                  sortBy !== "newest") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setFilterMode("all");
                      setPriorityFilter("all");
                      setSortBy("newest");
                    }}
                    className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-300 hover:text-white"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-3">
              {columns.map((col) => {
                const colTasks = filteredTasks.filter(
                  (t) => (t.status || columns[0]) === col
                );

                return (
                  <div
                    key={col}
                    className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-white">
                        {col}
                      </h2>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                        {colTasks.length}
                      </span>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: compactView ? "10px" : "16px",
                      }}
                    >
                      {colTasks.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
                          No tasks in {col}
                        </p>
                      ) : (
                        colTasks.map((task) => {
                          const dueLabel = formatDeadline(task.deadline);
                          const isOverdue =
                            task.deadline &&
                            !Number.isNaN(new Date(task.deadline).getTime()) &&
                            new Date(task.deadline) < new Date() &&
                            !isCompletedStage(task.status || col);

                          const activeReminders = Array.isArray(task.reminderDays)
                            ? task.reminderDays
                            : [];
                          const sentReminders = Array.isArray(task.remindersSent)
                            ? task.remindersSent
                            : [];
                          const subtasks = Array.isArray(task.subtasks)
                            ? task.subtasks
                            : [];
                          const doneSubtasksCount = subtasks.filter(
                            (s) => s.completed
                          ).length;
                          const comments = Array.isArray(task.comments)
                            ? task.comments
                            : [];
                          const isEditing = editingTaskId === task._id;
                          const isSubtasksOpen = openSubtasksTaskId === task._id;
                          const isCommentsOpen = openCommentsTaskId === task._id;

                          return (
                            <div
                              key={task._id}
                              style={{ borderRadius: "14px" }}
                              className={`border border-slate-700/80 bg-slate-900 shadow-sm transition hover:border-slate-600 ${
                                compactView ? "p-3" : "p-4"
                              }`}
                            >
                              {isEditing ? (
                                <div className="space-y-2.5 text-xs">
                                  <input
                                    type="text"
                                    value={editTitle}
                                    onChange={(e) =>
                                      setEditTitle(e.target.value)
                                    }
                                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm font-semibold text-white focus:border-indigo-500 focus:outline-none"
                                  />
                                  <input
                                    type="text"
                                    placeholder="Description..."
                                    value={editDescription}
                                    onChange={(e) =>
                                      setEditDescription(e.target.value)
                                    }
                                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                                  />
                                  <div className="flex items-center gap-2">
                                    <select
                                      value={editPriority}
                                      onChange={(e) =>
                                        setEditPriority(e.target.value)
                                      }
                                      className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
                                    >
                                      <option value="Low">Low</option>
                                      <option value="Medium">Medium</option>
                                      <option value="High">High</option>
                                    </select>
                                    <CompactCalendarPicker
                                      deadlineDate={editDeadlineDate}
                                      setDeadlineDate={setEditDeadlineDate}
                                      deadlineTime={editDeadlineTime}
                                      setDeadlineTime={setEditDeadlineTime}
                                    />
                                  </div>
                                  {editDeadlineDate && (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {REMINDER_PRESETS.map((day) => {
                                        const active =
                                          editReminderDays.includes(day);
                                        return (
                                          <button
                                            key={day}
                                            type="button"
                                            onClick={() =>
                                              toggleEditReminder(day)
                                            }
                                            className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                                              active
                                                ? "border-indigo-500 bg-indigo-600 text-white"
                                                : "border-slate-700 bg-slate-950 text-slate-300"
                                            }`}
                                          >
                                            {day}d
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                  <div className="flex items-center justify-end gap-2 pt-1">
                                    <button
                                      type="button"
                                      onClick={() => setEditingTaskId(null)}
                                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      disabled={savingTaskId === task._id}
                                      onClick={() =>
                                        handleSaveInlineEdit(task._id)
                                      }
                                      className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                                    >
                                      {savingTaskId === task._id
                                        ? "Saving..."
                                        : "Save"}
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <div className="flex items-start justify-between gap-2">
                                    <h3 className="text-sm font-semibold text-white">
                                      {task.title}
                                    </h3>
                                    <div className="flex shrink-0 items-center gap-1.5">
                                      <span
                                        className={`rounded-xl border px-2.5 py-0.5 text-[11px] font-semibold ${getPriorityStyle(
                                          task.priority
                                        )}`}
                                      >
                                        {task.priority || "Medium"}
                                      </span>
                                      {canCreateOrEditTasks && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => startInlineEdit(task)}
                                            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] text-slate-300 hover:border-indigo-500 hover:text-white"
                                          >
                                            Edit
                                          </button>
                                          <button
                                            type="button"
                                            disabled={
                                              deletingTaskId === task._id
                                            }
                                            onClick={() =>
                                              handleDeleteTask(task._id)
                                            }
                                            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                                          >
                                            {deletingTaskId === task._id
                                              ? "..."
                                              : "Del"}
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  {!compactView && task.description && (
                                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                                      {task.description}
                                    </p>
                                  )}

                                  <div
                                    style={{ gap: "8px" }}
                                    className="mt-3 flex flex-wrap items-center text-xs"
                                  >
                                    <span className="rounded-xl border border-slate-700/80 bg-slate-950/90 px-2.5 py-1 text-[11px] font-medium text-slate-200">
                                      {task.assignedTo ? (
                                        <>
                                          Assignee:{" "}
                                          <strong className="font-semibold text-indigo-300">
                                            {task.assignedTo}
                                          </strong>
                                        </>
                                      ) : (
                                        <span className="text-slate-300">
                                          Unassigned
                                        </span>
                                      )}
                                    </span>

                                    {dueLabel && (
                                      <span
                                        className={`rounded-xl border px-2.5 py-1 text-[11px] font-semibold ${
                                          isOverdue
                                            ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                                            : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                                        }`}
                                      >
                                        {isOverdue ? "Overdue: " : "Due: "}
                                        {dueLabel}
                                      </span>
                                    )}

                                    {!compactView &&
                                      task.deadline &&
                                      activeReminders.length > 0 && (
                                        <span className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-medium text-indigo-300">
                                          Reminders:{" "}
                                          {activeReminders.join("d, ")}d
                                        </span>
                                      )}

                                    {!compactView && sentReminders.length > 0 && (
                                      <span className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                                        Sent: {sentReminders.join("d, ")}d
                                      </span>
                                    )}
                                  </div>

                                  <div className="mt-2.5 flex items-center gap-3 text-[11px]">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenSubtasksTaskId(
                                          isSubtasksOpen ? null : task._id
                                        );
                                        setNewSubtaskText("");
                                      }}
                                      className="text-slate-300 hover:text-indigo-300"
                                    >
                                      ✓ Checklist ({doneSubtasksCount}/
                                      {subtasks.length})
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenCommentsTaskId(
                                          isCommentsOpen ? null : task._id
                                        );
                                        setNewCommentText("");
                                      }}
                                      className="text-slate-300 hover:text-indigo-300"
                                    >
                                      💬 Comments ({comments.length})
                                    </button>
                                  </div>

                                  {isSubtasksOpen && (
                                    <div className="mt-2.5 space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5 text-xs">
                                      {subtasks.map((st, idx) => (
                                        <label
                                          key={`${st.title}-${idx}`}
                                          className="flex cursor-pointer items-center gap-2 text-slate-200"
                                        >
                                          <input
                                            type="checkbox"
                                            checked={Boolean(st.completed)}
                                            onChange={() =>
                                              handleToggleSubtask(task, idx)
                                            }
                                            className="rounded border-slate-600 bg-slate-900 text-indigo-500"
                                          />
                                          <span
                                            className={
                                              st.completed
                                                ? "line-through text-slate-500"
                                                : ""
                                            }
                                          >
                                            {st.title}
                                          </span>
                                        </label>
                                      ))}
                                      <div className="flex items-center gap-1.5 pt-1">
                                        <input
                                          type="text"
                                          placeholder="Add subtask..."
                                          value={newSubtaskText}
                                          onChange={(e) =>
                                            setNewSubtaskText(e.target.value)
                                          }
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                              e.preventDefault();
                                              handleAddSubtaskToTask(task);
                                            }
                                          }}
                                          className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleAddSubtaskToTask(task)
                                          }
                                          className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-500"
                                        >
                                          Add
                                        </button>
                                      </div>
                                    </div>
                                  )}

                                  {isCommentsOpen && (
                                    <div className="mt-2.5 space-y-2 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5 text-xs">
                                      <div className="max-h-32 space-y-1.5 overflow-y-auto">
                                        {comments.length === 0 ? (
                                          <p className="text-[11px] text-slate-500">
                                            No comments yet.
                                          </p>
                                        ) : (
                                          comments.map((c, idx) => (
                                            <div
                                              key={c._id || idx}
                                              className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1.5"
                                            >
                                              <p className="text-slate-200">
                                                {c.text}
                                              </p>
                                              <p className="mt-0.5 text-[10px] text-slate-400">
                                                {c.authorEmail}
                                              </p>
                                            </div>
                                          ))
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1.5">
                                        <input
                                          type="text"
                                          placeholder="Write a comment..."
                                          value={newCommentText}
                                          onChange={(e) =>
                                            setNewCommentText(e.target.value)
                                          }
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                              e.preventDefault();
                                              handleAddComment(task._id);
                                            }
                                          }}
                                          className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                                        />
                                        <button
                                          type="button"
                                          disabled={
                                            postingCommentTaskId === task._id
                                          }
                                          onClick={() =>
                                            handleAddComment(task._id)
                                          }
                                          className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                                        >
                                          Post
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </>
                              )}

                              {canCreateOrEditTasks && (
                                <div
                                  style={{ gap: "8px" }}
                                  className="mt-3.5 flex flex-wrap items-center justify-between border-t border-slate-800 pt-3 text-xs"
                                >
                                  <select
                                    value={task.assignedTo || ""}
                                    onChange={(e) =>
                                      handleTaskUpdate(task._id, {
                                        assignedTo: e.target.value,
                                      })
                                    }
                                    className="max-w-[165px] truncate rounded-xl border border-slate-700/90 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:border-indigo-500 focus:outline-none"
                                  >
                                    <option value="">Unassigned</option>
                                    {assignableMembers.map((m) => (
                                      <option key={m.email} value={m.email}>
                                        {m.email} ({m.role})
                                      </option>
                                    ))}
                                  </select>

                                  <select
                                    value={task.status || col}
                                    onChange={(e) =>
                                      handleTaskUpdate(task._id, {
                                        status: e.target.value,
                                      })
                                    }
                                    className="rounded-xl border border-slate-700/90 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:border-indigo-500 focus:outline-none"
                                  >
                                    {columns.map((c) => (
                                      <option key={c} value={c}>
                                        {c}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>
    </div>
  );
}