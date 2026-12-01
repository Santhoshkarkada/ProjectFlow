import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import AuditLog from "@/models/AuditLog";
import Project from "@/models/Project";

function normalizeEmail(val) {
  return String(val || "").toLowerCase().trim();
}

export async function GET(req) {
  try {
    await connectMongoDB();
    const session = await getServerSession(authOptions);
    const currentEmail = normalizeEmail(session?.user?.email);

    if (!currentEmail) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const rawProjectId = String(searchParams.get("projectId") || "").trim();
    const projectId =
      rawProjectId &&
      rawProjectId !== "all" &&
      rawProjectId !== "undefined" &&
      rawProjectId !== "null"
        ? rawProjectId
        : "";

    // Project-specific audit log
    if (projectId) {
      if (!mongoose.Types.ObjectId.isValid(projectId)) {
        return NextResponse.json(
          { message: "Invalid projectId" },
          { status: 400 }
        );
      }

      const project = await Project.findById(projectId).lean();
      if (!project) {
        return NextResponse.json(
          { message: "Project not found" },
          { status: 404 }
        );
      }

      const objectId = new mongoose.Types.ObjectId(projectId);
      const logs = await AuditLog.find({
        $or: [{ projectId: objectId }, { projectId: String(projectId) }],
      })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();

      const strictlyScopedLogs = logs.filter(
        (entry) => String(entry.projectId || "") === String(projectId)
      );

      return NextResponse.json(
        {
          scope: "project",
          projectId,
          projectTitle: project.title || project.name || "Project",
          logs: strictlyScopedLogs,
        },
        { status: 200 }
      );
    }

    // Account-wide audit log across all projects owned by or shared with the current user
    const userProjects = await Project.find({
      $or: [
        { ownerEmail: currentEmail },
        { createdBy: currentEmail },
        { "members.email": currentEmail },
        { memberEmails: currentEmail },
      ],
    })
      .select("_id")
      .lean();

    const projectObjectIds = userProjects.map((p) => p._id);
    const projectStringIds = projectObjectIds.map((id) => String(id));

    const logs = await AuditLog.find({
      $or: [
        { projectId: { $in: projectObjectIds } },
        { projectId: { $in: projectStringIds } },
        { actorEmail: currentEmail },
        { assigneeEmail: currentEmail },
        { newAssigneeEmail: currentEmail },
        { previousAssigneeEmail: currentEmail },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(150)
      .lean();

    return NextResponse.json(
      {
        scope: "account",
        accountEmail: currentEmail,
        logs,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to load audit logs" },
      { status: 500 }
    );
  }
}