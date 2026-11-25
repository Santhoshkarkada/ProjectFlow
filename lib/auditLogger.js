import AuditLog from "@/models/AuditLog";

export async function recordAuditLog({
  project,
  actorEmail,
  actorRole,
  action,
  targetEmail = "",
  taskId = "",
  taskTitle = "",
  details,
  metadata = {},
}) {
  if (!project?._id || !details) return null;

  try {
    return await AuditLog.create({
      projectId: project._id,
      projectTitle: project.title || "Untitled Project",
      actorEmail: String(actorEmail || "").toLowerCase().trim(),
      actorRole: String(actorRole || "unknown").toLowerCase().trim(),
      action,
      targetEmail: String(targetEmail || "").toLowerCase().trim(),
      taskId: taskId ? String(taskId) : "",
      taskTitle: String(taskTitle || ""),
      details,
      metadata,
    });
  } catch (err) {
    console.error("Failed to record audit log:", err);
    return null;
  }
}