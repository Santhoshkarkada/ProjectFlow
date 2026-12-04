"use client";

import {
  buildTasksCsv,
  buildDeadlinesIcs,
  triggerFileDownload,
} from "@/lib/projectExport";

function safeSlug(title) {
  return (
    String(title || "project")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "project"
  );
}

export default function ProjectExportButtons({ project, tasks = [] }) {
  const title = project?.title || project?.name || "ProjectFlow";
  const slug = safeSlug(title);

  function handleExportCsv() {
    const csv = buildTasksCsv(tasks, title);
    triggerFileDownload(csv, `${slug}-tasks.csv`, "text/csv;charset=utf-8;");
  }

  function handleExportIcs() {
    const ics = buildDeadlinesIcs(tasks, title);
    triggerFileDownload(
      ics,
      `${slug}-deadlines.ics`,
      "text/calendar;charset=utf-8;"
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleExportCsv}
        className="rounded-xl border border-slate-700/90 bg-[#0F1624] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-500 hover:text-white"
      >
        Export CSV
      </button>
      <button
        type="button"
        onClick={handleExportIcs}
        className="rounded-xl border border-slate-700/90 bg-[#0F1624] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-500 hover:text-white"
      >
        Export .ics
      </button>
    </div>
  );
}