import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Project from "@/models/Project";
import Task from "@/models/Task";
import AuditLog from "@/models/AuditLog";
import { sendTaskAssignmentEmail } from "@/lib/taskAssignmentEmail";

function normalizeEmail(val) {
  return String(val || "").toLowerCase().trim();
}

export async function GET(req, context) {
  try {
    await connectMongoDB();
    const session = await getServerSession(authOptions);
    const currentEmail = normalizeEmail(session?.user?.email);

    if (!currentEmail) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const params = await context.params;
    const projectId = String(params?.id || params?.projectId || "").trim();

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      return NextResponse.json({ message: "Invalid project ID" }, { status: 400 });
    }

    const projectObjectId = new mongoose.Types.ObjectId(projectId);
    const tasks = await Task.find({
      $or: [{ projectId: projectObjectId }, { projectId }],
    })
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ tasks }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to load tasks" },
      { status: 500 }
    );
  }
}

export async function POST(req, context) {
  try {
    await connectMongoDB();
    const session = await getServerSession(authOptions);
    const actorEmail = normalizeEmail(session?.user?.email);
    const actorName = String(session?.user?.name || "").trim() || actorEmail;

    if (!actorEmail) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const params = await context.params;
    const projectId = String(params?.id || params?.projectId || "").trim();

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      return NextResponse.json({ message: "Invalid project ID" }, { status: 400 });
    }

    const project = await Project.findById(projectId).lean();
    if (!project) {
      return NextResponse.json({ message: "Project not found" }, { status: 404 });
    }

    const body = await req.json();
    const title = String(body.title || body.name || "").trim();
    if (!title) {
      return NextResponse.json(
        { message: "Task title is required" },
        { status: 400 }
      );
    }

    const assigneeEmail = normalizeEmail(
      body.assigneeEmail || body.assignee || body.assignedTo || ""
    );
    const notes = String(body.notes ?? body.description ?? "").trim();
    const status = String(body.status || body.stage || "Phase 1: Planning").trim();
    const priority = String(body.priority || "Medium").trim();
    const deadline = body.deadline || body.dueDate || null;

    const task = await Task.create({
      projectId: new mongoose.Types.ObjectId(projectId),
      title,
      notes,
      description: notes,
      status,
      priority,
      assigneeEmail,
      assignee: assigneeEmail,
      assignedBy: actorEmail,
      createdBy: actorEmail,
      deadline: deadline ? new Date(deadline) : null,
    });

    const projectTitle = project.title || project.name || "Project";

    try {
      await AuditLog.create({
        projectId: new mongoose.Types.ObjectId(projectId),
        projectTitle,
        taskTitle: title,
        action: "TASK_CREATED",
        detail: assigneeEmail
          ? `Created task "${title}" and assigned to ${assigneeEmail}`
          : `Created task "${title}"`,
        message: assigneeEmail
          ? `Created task "${title}" and assigned to ${assigneeEmail}`
          : `Created task "${title}"`,
        targetEmail: assigneeEmail || "",
        actorEmail,
      });
    } catch (auditErr) {
      console.error("Task AuditLog error:", auditErr?.message || auditErr);
    }

    let emailStatus = { emailSent: false, emailError: "" };
    if (assigneeEmail) {
      try {
        emailStatus = await sendTaskAssignmentEmail({
          toEmail: assigneeEmail,
          assignedBy: actorName,
          projectId: String(project._id),
          projectTitle,
          taskTitle: title,
          taskDescription: notes,
          status,
          priority,
          deadline: task.deadline,
        });
      } catch (mailErr) {
        emailStatus = {
          emailSent: false,
          emailError: mailErr?.message || "Failed to send task assignment email",
        };
      }
    }

    return NextResponse.json(
      {
        task,
        ...emailStatus,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to create task" },
      { status: 500 }
    );
  }
}