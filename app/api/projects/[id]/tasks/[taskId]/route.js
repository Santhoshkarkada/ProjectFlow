import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Task from "@/models/Task";
import Project from "@/models/Project";
import AuditLog from "@/models/AuditLog";
import {
  sendTaskAssignmentEmail,
  sendTaskActivityEmail,
} from "@/lib/taskAssignmentEmail";
import { extractMentions } from "@/lib/mentions";

let NotificationModel = null;
try {
  NotificationModel = (await import("@/models/Notification")).default;
} catch {
  NotificationModel = null;
}

function normalizeEmail(val) {
  return String(val || "").toLowerCase().trim();
}

function extractEmailField(task) {
  if (!task || typeof task !== "object") return "";
  const candidates = [
    task.assigneeEmail,
    task.assignedToEmail,
    task.memberEmail,
    typeof task.assignee === "object" ? task.assignee?.email : task.assignee,
    typeof task.assignedTo === "object"
      ? task.assignedTo?.email
      : task.assignedTo,
  ];
  for (const c of candidates) {
    const clean = normalizeEmail(c);
    if (clean && clean.includes("@")) return clean;
  }
  return "";
}

async function resolveProjectId(context) {
  const params = await context.params;
  return params?.id || params?.projectId;
}

function formatAssignee(email) {
  const clean = String(email || "").trim();
  return clean || "Unassigned";
}

function getNewCommentMentions(existingComments, updatedComments, members, actorEmail) {
  const prevList = Array.isArray(existingComments) ? existingComments : [];
  const nextList = Array.isArray(updatedComments) ? updatedComments : [];

  const prevKeys = new Set(
    prevList.map((c) =>
      String(c?.id || c?._id || `${c?.authorEmail || ""}:${c?.text || ""}`)
    )
  );

  const addedComments = nextList.filter((c) => {
    const key = String(
      c?.id || c?._id || `${c?.authorEmail || ""}:${c?.text || ""}`
    );
    return !prevKeys.has(key);
  });

  const commentsToScan =
    addedComments.length > 0
      ? addedComments
      : nextList.length > prevList.length
      ? nextList.slice(prevList.length)
      : [];

  const mentioned = new Set();
  for (const comment of commentsToScan) {
    const hits = extractMentions(comment?.text || "", members || []);
    for (const email of hits) {
      if (email !== actorEmail) {
        mentioned.add(email);
      }
    }
  }

  return Array.from(mentioned);
}

function buildChangeSummary({ existing, updateFields, updated }) {
  const changes = [];

  const prevAssignee = extractEmailField(existing);
  const nextAssignee =
    updateFields.assigneeEmail !== undefined
      ? normalizeEmail(updateFields.assigneeEmail)
      : prevAssignee;

  if (
    updateFields.assigneeEmail !== undefined &&
    prevAssignee !== nextAssignee
  ) {
    changes.push(
      `Assignee changed from ${formatAssignee(prevAssignee)} to ${formatAssignee(
        nextAssignee
      )}`
    );
  }

  const prevStage = String(existing.status || existing.stage || "").trim();
  const nextStage =
    updateFields.status !== undefined
      ? String(updateFields.status || "").trim()
      : prevStage;

  if (updateFields.status !== undefined && prevStage !== nextStage) {
    changes.push(
      `Stage changed from ${prevStage || "None"} to ${nextStage || "None"}`
    );
  }

  const prevPriority = String(existing.priority || "Medium").trim();
  const nextPriority =
    updateFields.priority !== undefined
      ? String(updateFields.priority || "Medium").trim()
      : prevPriority;

  if (updateFields.priority !== undefined && prevPriority !== nextPriority) {
    changes.push(`Priority changed from ${prevPriority} to ${nextPriority}`);
  }

  const prevTitle = String(existing.title || "").trim();
  const nextTitle =
    updateFields.title !== undefined
      ? String(updateFields.title || "").trim()
      : prevTitle;

  if (updateFields.title !== undefined && prevTitle !== nextTitle) {
    changes.push(`Title changed from "${prevTitle}" to "${nextTitle}"`);
  }

  if (updateFields.deadline !== undefined) {
    const prevDeadline = existing.deadline
      ? new Date(existing.deadline).toISOString()
      : "";
    const nextDeadline = updateFields.deadline
      ? new Date(updateFields.deadline).toISOString()
      : "";
    if (prevDeadline !== nextDeadline) {
      changes.push(
        `Deadline ${
          nextDeadline
            ? `updated to ${new Date(nextDeadline).toLocaleString([], {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}`
            : "cleared"
        }`
      );
    }
  }

  if (changes.length === 0) {
    changes.push(
      `Task details updated (Current assignee: ${formatAssignee(
        updated.assigneeEmail
      )})`
    );
  }

  return {
    summary: changes.join(" • "),
    prevAssignee,
    nextAssignee,
    prevStage,
    nextStage,
    prevPriority,
    nextPriority,
    prevTitle,
    nextTitle,
  };
}

async function updateTaskHandler(req, context) {
  try {
    await connectMongoDB();
    const session = await getServerSession(authOptions);
    const actorEmail = normalizeEmail(session?.user?.email);
    const actorName = String(session?.user?.name || "").trim() || actorEmail;

    const params = await context.params;
    const projectId = await resolveProjectId(context);
    const { taskId } = params;

    if (
      !mongoose.Types.ObjectId.isValid(projectId) ||
      !mongoose.Types.ObjectId.isValid(taskId)
    ) {
      return NextResponse.json(
        { message: "Invalid project or task ID" },
        { status: 400 }
      );
    }

    const body = await req.json();

    const existing = await Task.findOne({ _id: taskId, projectId }).lean();
    if (!existing) {
      return NextResponse.json({ message: "Task not found" }, { status: 404 });
    }

    const previousAssignee = extractEmailField(existing);

    const updateFields = {};

    if (typeof body.title === "string" && body.title.trim()) {
      updateFields.title = body.title.trim();
    }
    if (typeof body.notes === "string") {
      updateFields.notes = body.notes;
      updateFields.description = body.notes;
    } else if (typeof body.description === "string") {
      updateFields.description = body.description;
      updateFields.notes = body.description;
    }
    if (typeof body.status === "string" && body.status.trim()) {
      updateFields.status = body.status.trim();
      updateFields.stage = body.status.trim();
    } else if (typeof body.stage === "string" && body.stage.trim()) {
      updateFields.stage = body.stage.trim();
      updateFields.status = body.stage.trim();
    }
    if (typeof body.priority === "string") {
      updateFields.priority = body.priority;
    }
    if (Object.prototype.hasOwnProperty.call(body, "assigneeEmail")) {
      const cleanAssignee = normalizeEmail(body.assigneeEmail);
      updateFields.assigneeEmail = cleanAssignee;
      updateFields.assignee = cleanAssignee;
    } else if (Object.prototype.hasOwnProperty.call(body, "assignee")) {
      const cleanAssignee = normalizeEmail(body.assignee);
      updateFields.assigneeEmail = cleanAssignee;
      updateFields.assignee = cleanAssignee;
    }
    if (Object.prototype.hasOwnProperty.call(body, "deadline")) {
      updateFields.deadline = body.deadline ? new Date(body.deadline) : null;
    }

    const incomingSubtasks = Array.isArray(body.subtasks)
      ? body.subtasks
      : Array.isArray(body.checklist)
      ? body.checklist
      : null;

    if (incomingSubtasks !== null) {
      updateFields.subtasks = incomingSubtasks.map((s, idx) => ({
        id: String(s?.id || s?._id || `sub-${Date.now()}-${idx}`),
        title: String(s?.title || s?.text || "Subtask").trim(),
        completed: Boolean(s?.completed ?? s?.done ?? false),
      }));
    }

    if (Array.isArray(body.comments)) {
      updateFields.comments = body.comments.map((c, idx) => ({
        id: String(c?.id || c?._id || `cmt-${Date.now()}-${idx}`),
        text: String(c?.text || c?.message || "").trim(),
        authorEmail: String(c?.authorEmail || actorEmail || "Member").trim(),
        createdAt: c?.createdAt ? new Date(c.createdAt) : new Date(),
      }));
    }

    const updated = await Task.findOneAndUpdate(
      { _id: taskId, projectId },
      { $set: updateFields },
      { returnDocument: "after" }
    ).lean();

    const project = await Project.findById(projectId).lean();
    const projectTitle = project?.title || project?.name || "Project";
    const taskTitle = updated.title || updated.name || "Untitled Task";
    const nextAssignee = extractEmailField(updated);

    const mentionedEmails = Array.isArray(updateFields.comments)
      ? getNewCommentMentions(
          existing.comments,
          updateFields.comments,
          project?.members || [],
          actorEmail
        )
      : [];

    const info = buildChangeSummary({ existing, updateFields, updated });
    const assigneeChanged =
      updateFields.assigneeEmail !== undefined &&
      info.prevAssignee !== info.nextAssignee;
    const stageChanged =
      updateFields.status !== undefined && info.prevStage !== info.nextStage;

    try {
      const action = assigneeChanged
        ? "TASK_REASSIGNED"
        : stageChanged
        ? "STAGE_MOVED"
        : "TASK_UPDATED";

      await AuditLog.create({
        projectId,
        projectTitle,
        taskId: updated._id,
        taskTitle,
        action,
        detail: info.summary,
        message: info.summary,
        previousAssigneeEmail: info.prevAssignee,
        newAssigneeEmail: info.nextAssignee,
        assigneeEmail: updated.assigneeEmail || "",
        previousStatus: info.prevStage,
        newStatus: info.nextStage,
        previousPriority: info.prevPriority,
        newPriority: info.nextPriority,
        actorEmail,
      });
    } catch {
      // Do not fail task update if audit log fails
    }

    if (NotificationModel && mentionedEmails.length > 0) {
      try {
        await Promise.all(
          mentionedEmails.map((recipientEmail) =>
            NotificationModel.create({
              recipientEmail,
              projectId,
              projectTitle,
              message: `${actorName} mentioned you in "${taskTitle}"`,
              read: false,
            })
          )
        );
      } catch {
        // Ignore notification errors
      }
    }

    let emailStatus = { emailSent: false, emailError: "" };
    try {
      if (nextAssignee && nextAssignee !== previousAssignee) {
        emailStatus = await sendTaskAssignmentEmail({
          toEmail: nextAssignee,
          assignedBy: actorName,
          projectId: String(projectId),
          projectTitle,
          taskTitle,
          taskDescription: updated.notes || updated.description || "",
          status: updated.status || updated.stage || "Phase 1: Planning",
          priority: updated.priority || "Medium",
          deadline: updated.deadline || updated.dueDate || null,
        });
      } else if (nextAssignee) {
        emailStatus = await sendTaskActivityEmail({
          toEmail: nextAssignee,
          actorName,
          actionLabel: stageChanged ? "Task Stage Updated" : "Task Updated",
          summary: info.summary,
          projectId: String(projectId),
          projectTitle,
          taskTitle,
          taskDescription: updated.notes || updated.description || "",
          status: updated.status || updated.stage || "Phase 1: Planning",
          priority: updated.priority || "Medium",
          deadline: updated.deadline || updated.dueDate || null,
        });
      }

      for (const mentionedEmail of mentionedEmails) {
        await sendTaskActivityEmail({
          toEmail: mentionedEmail,
          actorName,
          actionLabel: "Mentioned in Task Comment",
          summary: `${actorName} mentioned you on "${taskTitle}"`,
          projectId: String(projectId),
          projectTitle,
          taskTitle,
          taskDescription: updated.notes || updated.description || "",
          status: updated.status || updated.stage || "Phase 1: Planning",
          priority: updated.priority || "Medium",
          deadline: updated.deadline || updated.dueDate || null,
        });
      }
    } catch (mailErr) {
      emailStatus = {
        emailSent: false,
        emailError: mailErr?.message || "Failed to send task email",
      };
    }

    return NextResponse.json(
      { task: updated, mentionedEmails, ...emailStatus },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to update task" },
      { status: 500 }
    );
  }
}

export async function PATCH(req, context) {
  return updateTaskHandler(req, context);
}

export async function PUT(req, context) {
  return updateTaskHandler(req, context);
}

export async function DELETE(req, context) {
  try {
    await connectMongoDB();
    const session = await getServerSession(authOptions);
    const actorEmail = normalizeEmail(session?.user?.email);
    const actorName = String(session?.user?.name || "").trim() || actorEmail;

    const params = await context.params;
    const projectId = await resolveProjectId(context);
    const { taskId } = params;

    if (
      !mongoose.Types.ObjectId.isValid(projectId) ||
      !mongoose.Types.ObjectId.isValid(taskId)
    ) {
      return NextResponse.json(
        { message: "Invalid project or task ID" },
        { status: 400 }
      );
    }

    const deleted = await Task.findOneAndDelete({
      _id: taskId,
      projectId,
    }).lean();

    if (!deleted) {
      return NextResponse.json({ message: "Task not found" }, { status: 404 });
    }

    const project = await Project.findById(projectId).lean();
    const projectTitle = project?.title || project?.name || "Project";
    const lastAssignee = extractEmailField(deleted);
    const summary = `Deleted task (Last assignee: ${formatAssignee(
      lastAssignee
    )}, Stage: ${deleted.status || "None"})`;

    try {
      await AuditLog.create({
        projectId,
        projectTitle,
        taskId: deleted._id,
        taskTitle: deleted.title,
        action: "TASK_DELETED",
        detail: summary,
        message: summary,
        previousAssigneeEmail: lastAssignee,
        newAssigneeEmail: "",
        assigneeEmail: lastAssignee,
        previousStatus: deleted.status || "",
        actorEmail,
      });
    } catch {
      // Ignore audit log error
    }

    let emailStatus = {
      emailSent: false,
      emailError: "No assignee email found on deleted task",
    };

    if (lastAssignee) {
      try {
        emailStatus = await sendTaskActivityEmail({
          toEmail: lastAssignee,
          actorName,
          actionLabel: "Task Deleted",
          summary,
          projectId: String(projectId),
          projectTitle,
          taskTitle: deleted.title || deleted.name || "Untitled Task",
          taskDescription: deleted.notes || deleted.description || "",
          status: deleted.status || deleted.stage || "Phase 1: Planning",
          priority: deleted.priority || "Medium",
          deadline: deleted.deadline || deleted.dueDate || null,
        });
      } catch (mailErr) {
        emailStatus = {
          emailSent: false,
          emailError: mailErr?.message || "Failed to send task deletion email",
        };
      }
    }

    console.log("[DELETE TASK EMAIL]", {
      taskId,
      lastAssignee,
      ...emailStatus,
    });

    return NextResponse.json(
      { success: true, recipient: lastAssignee, ...emailStatus },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to delete task" },
      { status: 500 }
    );
  }
}