function escapeCsv(value) {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function formatIcsDate(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

function escapeIcsText(str) {
  return String(str || "")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function buildTasksCsv(tasks = [], projectTitle = "ProjectFlow") {
  const headers = [
    "Project",
    "Task Title",
    "Phase / Status",
    "Priority",
    "Assignee",
    "Deadline",
  ];

  const rows = tasks.map((t) => [
    escapeCsv(projectTitle),
    escapeCsv(t.title || ""),
    escapeCsv(t.status || ""),
    escapeCsv(t.priority || "MEDIUM"),
    escapeCsv(t.assigneeEmail || t.assignee || "Unassigned"),
    escapeCsv(t.deadline ? new Date(t.deadline).toISOString() : ""),
  ]);

  return [headers.map(escapeCsv).join(","), ...rows.map((r) => r.join(","))].join(
    "\n"
  );
}

export function buildDeadlinesIcs(tasks = [], projectTitle = "ProjectFlow") {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ProjectFlow//Task Deadlines//EN",
    "CALSCALE:GREGORIAN",
  ];

  tasks.forEach((task, idx) => {
    if (!task?.deadline) return;
    const start = formatIcsDate(task.deadline);
    if (!start) return;

    const uid = `${task._id || task.id || idx}-${start}@projectflow.local`;
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${escapeIcsText(uid)}`);
    lines.push(`DTSTAMP:${formatIcsDate(new Date())}`);
    lines.push(`DTSTART:${start}`);
    lines.push(`DTEND:${start}`);
    lines.push(
      `SUMMARY:${escapeIcsText(`[${projectTitle}] ${task.title || "Task"}`)}`
    );
    lines.push(
      `DESCRIPTION:${escapeIcsText(
        `Phase: ${task.status || "Active"} | Priority: ${task.priority || "MEDIUM"}`
      )}`
    );
    lines.push("END:VEVENT");
  });

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function triggerFileDownload(content, filename, mimeType) {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}