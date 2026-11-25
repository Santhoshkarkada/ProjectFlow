import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Project from "@/models/Project";
import Task from "@/models/Task";
import Notification from "@/models/Notification";
import { recordAuditLog } from "@/lib/auditLogger";
import {
  canAssignTaskTo,
  getUserProjectAccess,
} from "@/lib/projectPermissions";

function normalizeReminderDays(input) {
  if (!Array.isArray(input)) return [10, 5, 2];
  const cleaned = [
    ...new Set(
      input
        .map((n) => Number(n))
        .filter((n) => Number.isInteger(n) && n > 0 && n <= 365)
    ),
  ];
  return cleaned.sort((a, b) => b - a);
}

function normalizeSubtasks(input) {
  if (!Array.isArray(input)) return [];
  return input
    .map((item) => ({
      title: String(item?.title || "").trim(),
      completed: Boolean(item?.completed),
    }))
    .filter((item) => item.title.length > 0);
}

export async function GET(request, { params }) {
  const { id } = await params;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectMongoDB();

    const project = await Project.findById(id).lean();
    if (!project) {
      return NextResponse.json({ message: "Project not found" }, { status: 404 });
    }

    const access = getUserProjectAccess(project, session.user.email);
    if (!access.canRead) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const tasks = await Task.find({ projectId: id })
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ tasks }, { status: 200 });
  } catch (error) {
    console.error("Error loading tasks:", error);
    return NextResponse.json(
      { message: "Failed to load tasks" },
      { status: 500 }
    );
  }
}

export async function POST(request, { params }) {
  const { id } = await params;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectMongoDB();

    const project = await Project.findById(id);
    if (!project) {
      return NextResponse.json({ message: "Project not found" }, { status: 404 });
    }

    const access = getUserProjectAccess(project, session.user.email);
    if (!access.canWrite) {
      return NextResponse.json(
        { message: "Employees do not have permission to create tasks" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const title = (body.title || "").trim();
    if (!title) {
      return NextResponse.json(
        { message: "Task title is required" },
        { status: 400 }
      );
    }

    const assignedTo = (body.assignedTo || "").toLowerCase().trim();
    if (!canAssignTaskTo(project, session.user.email, assignedTo)) {
      return NextResponse.json(
        {
          message:
            access.role === "admin"
              ? "Admins can only assign tasks to employees"
              : "Invalid assignee for this project",
        },
        { status: 403 }
      );
    }

    const rawDeadline = body.deadline ? new Date(body.deadline) : null;
    const validDeadline =
      rawDeadline && !Number.isNaN(rawDeadline.getTime())
        ? rawDeadline
        : null;
    const defaultStep =
      Array.isArray(project.steps) && project.steps.length > 0
        ? project.steps[0]
        : "To Do";

    const reminderDays = validDeadline
      ? normalizeReminderDays(body.reminderDays ?? [10, 5, 2])
      : [];

    const task = await Task.create({
      projectId: project._id,
      title,
      description: (body.description || "").trim(),
      status: body.status || defaultStep,
      priority: ["Low", "Medium", "High"].includes(body.priority)
        ? body.priority
        : "Medium",
      assignedTo,
      deadline: validDeadline,
      reminderDays,
      remindersSent: [],
      subtasks: normalizeSubtasks(body.subtasks),
      comments: [],
    });

    const actor = session.user.email.toLowerCase().trim();

    await recordAuditLog({
      project,
      actorEmail: actor,
      actorRole: access.role,
      action: "task_assigned",
      targetEmail: task.assignedTo || "",
      taskId: task._id,
      taskTitle: task.title,
      details: task.assignedTo
        ? `Assigned "${task.title}" to ${task.assignedTo} (${task.status}, ${task.priority})`
        : `Created unassigned task "${task.title}" (${task.status}, ${task.priority})`,
      metadata: {
        status: task.status,
        priority: task.priority,
        deadline: task.deadline ? new Date(task.deadline).toISOString() : null,
      },
    });

    if (task.assignedTo) {
      await Notification.create({
        userEmail: task.assignedTo,
        projectId: project._id,
        projectTitle: project.title,
        taskId: task._id,
        taskTitle: task.title,
        assignedBy: actor,
        deadline: task.deadline,
        type: "task_assigned",
        message:
          task.assignedTo === actor
            ? `You assigned yourself to "${task.title}"`
            : `${actor} assigned you to "${task.title}"`,
      });
    }

    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    console.error("Error creating task:", error);
    return NextResponse.json(
      { message: "Failed to create task" },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  const { id } = await params;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectMongoDB();

    const project = await Project.findById(id);
    if (!project) {
      return NextResponse.json({ message: "Project not found" }, { status: 404 });
    }

    const access = getUserProjectAccess(project, session.user.email);
    const body = await request.json();
    const { taskId, ...updates } = body;

    if (!taskId) {
      return NextResponse.json(
        { message: "taskId is required" },
        { status: 400 }
      );
    }

    const existingTask = await Task.findOne({ _id: taskId, projectId: id });
    if (!existingTask) {
      return NextResponse.json({ message: "Task not found" }, { status: 404 });
    }

    const actor = session.user.email.toLowerCase().trim();

    const isCommentOnly =
      typeof updates.commentText === "string" &&
      updates.commentText.trim().length > 0 &&
      Object.keys(updates).length === 1;

    if (!access.canWrite && !(isCommentOnly && access.canRead)) {
      return NextResponse.json(
        { message: "Employees cannot modify task settings" },
        { status: 403 }
      );
    }

    const prevTitle = existingTask.title;
    const prevStatus = existingTask.status;
    const prevPriority = existingTask.priority;
    const prevAssignee = (existingTask.assignedTo || "").toLowerCase().trim();
    const prevDeadlineMs = existingTask.deadline
      ? new Date(existingTask.deadline).getTime()
      : null;

    let shouldResetSent = false;

    if (typeof updates.title === "string" && updates.title.trim()) {
      existingTask.title = updates.title.trim();
    }
    if (typeof updates.description === "string") {
      existingTask.description = updates.description.trim();
    }
    if (typeof updates.status === "string" && updates.status.trim()) {
      existingTask.status = updates.status.trim();
    }
    if (["Low", "Medium", "High"].includes(updates.priority)) {
      existingTask.priority = updates.priority;
    }
    if (typeof updates.assignedTo === "string") {
      const nextAssignee = updates.assignedTo.toLowerCase().trim();
      if (!canAssignTaskTo(project, session.user.email, nextAssignee)) {
        return NextResponse.json(
          {
            message:
              access.role === "admin"
                ? "Admins can only assign tasks to employees"
                : "Invalid assignee for this project",
          },
          { status: 403 }
        );
      }
      if (nextAssignee !== prevAssignee) {
        shouldResetSent = true;
      }
      existingTask.assignedTo = nextAssignee;
    }
    if (updates.deadline !== undefined) {
      if (!updates.deadline) {
        if (prevDeadlineMs !== null) {
          shouldResetSent = true;
        }
        existingTask.deadline = null;
        existingTask.reminderDays = [];
      } else {
        const parsed = new Date(updates.deadline);
        if (!Number.isNaN(parsed.getTime())) {
          if (parsed.getTime() !== prevDeadlineMs) {
            shouldResetSent = true;
          }
          existingTask.deadline = parsed;
          if (
            updates.reminderDays === undefined &&
            (!Array.isArray(existingTask.reminderDays) ||
              existingTask.reminderDays.length === 0)
          ) {
            existingTask.reminderDays = [10, 5, 2];
          }
        }
      }
    }
    if (updates.reminderDays !== undefined) {
      existingTask.reminderDays = existingTask.deadline
        ? normalizeReminderDays(updates.reminderDays)
        : [];
      shouldResetSent = true;
    }
    if (Array.isArray(updates.subtasks)) {
      existingTask.subtasks = normalizeSubtasks(updates.subtasks);
    }
    if (typeof updates.commentText === "string" && updates.commentText.trim()) {
      if (!Array.isArray(existingTask.comments)) {
        existingTask.comments = [];
      }
      existingTask.comments.push({
        authorEmail: actor,
        text: updates.commentText.trim(),
        createdAt: new Date(),
      });
    }

    if (shouldResetSent) {
      existingTask.remindersSent = [];
    }

    await existingTask.save();

    const nextAssignee = (existingTask.assignedTo || "").toLowerCase().trim();
    const nextDeadlineMs = existingTask.deadline
      ? new Date(existingTask.deadline).getTime()
      : null;

    if (nextAssignee !== prevAssignee) {
      await recordAuditLog({
        project,
        actorEmail: actor,
        actorRole: access.role,
        action: "task_reassigned",
        targetEmail: nextAssignee || prevAssignee,
        taskId: existingTask._id,
        taskTitle: existingTask.title,
        details: `Reassigned "${existingTask.title}" from ${
          prevAssignee || "unassigned"
        } to ${nextAssignee || "unassigned"}`,
        metadata: {
          fromAssignee: prevAssignee || null,
          toAssignee: nextAssignee || null,
        },
      });
    } else if (existingTask.status !== prevStatus) {
      await recordAuditLog({
        project,
        actorEmail: actor,
        actorRole: access.role,
        action: "task_status_changed",
        targetEmail: nextAssignee,
        taskId: existingTask._id,
        taskTitle: existingTask.title,
        details: `Moved "${existingTask.title}" from "${prevStatus}" to "${existingTask.status}"`,
        metadata: {
          fromStatus: prevStatus,
          toStatus: existingTask.status,
        },
      });
    } else if (nextDeadlineMs !== prevDeadlineMs) {
      await recordAuditLog({
        project,
        actorEmail: actor,
        actorRole: access.role,
        action: "task_deadline_changed",
        targetEmail: nextAssignee,
        taskId: existingTask._id,
        taskTitle: existingTask.title,
        details: existingTask.deadline
          ? `Updated deadline for "${existingTask.title}" to ${new Date(
              existingTask.deadline
            ).toLocaleString()}`
          : `Cleared deadline for "${existingTask.title}"`,
        metadata: {
          deadline: existingTask.deadline
            ? new Date(existingTask.deadline).toISOString()
            : null,
        },
      });
    } else if (
      existingTask.title !== prevTitle ||
      existingTask.priority !== prevPriority ||
      updates.description !== undefined
    ) {
      await recordAuditLog({
        project,
        actorEmail: actor,
        actorRole: access.role,
        action: "task_updated",
        targetEmail: nextAssignee,
        taskId: existingTask._id,
        taskTitle: existingTask.title,
        details: `Updated task "${existingTask.title}" (priority: ${existingTask.priority})`,
        metadata: {
          priority: existingTask.priority,
        },
      });
    } else if (Array.isArray(updates.subtasks)) {
      const doneCount = existingTask.subtasks.filter((s) => s.completed).length;
      await recordAuditLog({
        project,
        actorEmail: actor,
        actorRole: access.role,
        action: "subtasks_updated",
        targetEmail: nextAssignee,
        taskId: existingTask._id,
        taskTitle: existingTask.title,
        details: `Updated checklist on "${existingTask.title}" (${doneCount}/${existingTask.subtasks.length} done)`,
      });
    } else if (typeof updates.commentText === "string" && updates.commentText.trim()) {
      await recordAuditLog({
        project,
        actorEmail: actor,
        actorRole: access.role,
        action: "comment_added",
        targetEmail: nextAssignee,
        taskId: existingTask._id,
        taskTitle: existingTask.title,
        details: `Commented on "${existingTask.title}": "${updates.commentText.trim()}"`,
      });
    }

    if (nextAssignee && nextAssignee !== prevAssignee) {
      await Notification.create({
        userEmail: nextAssignee,
        projectId: project._id,
        projectTitle: project.title,
        taskId: existingTask._id,
        taskTitle: existingTask.title,
        assignedBy: actor,
        deadline: existingTask.deadline,
        type: "task_assigned",
        message:
          nextAssignee === actor
            ? `You assigned yourself to "${existingTask.title}"`
            : `${actor} assigned you to "${existingTask.title}"`,
      });
    } else if (nextAssignee && nextDeadlineMs !== prevDeadlineMs) {
      await Notification.create({
        userEmail: nextAssignee,
        projectId: project._id,
        projectTitle: project.title,
        taskId: existingTask._id,
        taskTitle: existingTask.title,
        assignedBy: actor,
        deadline: existingTask.deadline,
        type: "deadline_updated",
        message: existingTask.deadline
          ? `Deadline updated for "${existingTask.title}"`
          : `Deadline removed from "${existingTask.title}"`,
      });
    }

    return NextResponse.json({ task: existingTask }, { status: 200 });
  } catch (error) {
    console.error("Error updating task:", error);
    return NextResponse.json(
      { message: "Failed to update task" },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  const { id } = await params;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectMongoDB();

    const project = await Project.findById(id);
    if (!project) {
      return NextResponse.json({ message: "Project not found" }, { status: 404 });
    }

    const access = getUserProjectAccess(project, session.user.email);
    if (!access.canWrite) {
      return NextResponse.json(
        { message: "Employees cannot delete tasks" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get("taskId");
    if (!taskId) {
      return NextResponse.json(
        { message: "taskId is required" },
        { status: 400 }
      );
    }

    const deleted = await Task.findOneAndDelete({ _id: taskId, projectId: id });
    if (!deleted) {
      return NextResponse.json({ message: "Task not found" }, { status: 404 });
    }

    const actor = session.user.email.toLowerCase().trim();
    const deletedAssignee = (deleted.assignedTo || "").toLowerCase().trim();

    await recordAuditLog({
      project,
      actorEmail: actor,
      actorRole: access.role,
      action: "task_deleted",
      targetEmail: deletedAssignee,
      taskId: deleted._id,
      taskTitle: deleted.title,
      details: `Deleted task "${deleted.title}" (was ${
        deletedAssignee || "unassigned"
      }, stage: ${deleted.status})`,
      metadata: {
        previousAssignee: deletedAssignee || null,
        previousStatus: deleted.status,
      },
    });

    return NextResponse.json({ deletedTaskId: taskId }, { status: 200 });
  } catch (error) {
    console.error("Error deleting task:", error);
    return NextResponse.json(
      { message: "Failed to delete task" },
      { status: 500 }
    );
  }
}