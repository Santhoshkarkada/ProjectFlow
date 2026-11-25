import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Project from "@/models/Project";
import AuditLog from "@/models/AuditLog";
import { getUserProjectAccess } from "@/lib/projectPermissions";

export async function GET(request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectMongoDB();

    const actorEmail = String(session.user.email).toLowerCase().trim();
    const { searchParams } = new URL(request.url);
    const filterProjectId = String(searchParams.get("projectId") || "").trim();
    const filterAction = String(searchParams.get("action") || "").trim();
    const q = String(searchParams.get("q") || "")
      .toLowerCase()
      .trim();

    const allProjects = await Project.find({}).lean();
    const readableProjects = allProjects.filter(
      (proj) => getUserProjectAccess(proj, actorEmail).canRead
    );

    if (readableProjects.length === 0) {
      return NextResponse.json(
        {
          logs: [],
          projects: [],
          message: "No accessible projects found.",
        },
        { status: 200 }
      );
    }

    const readableMap = new Map();
    const allowedObjectIds = [];

    for (const proj of readableProjects) {
      const idStr = String(proj._id);
      const access = getUserProjectAccess(proj, actorEmail);
      readableMap.set(idStr, {
        projectId: idStr,
        projectTitle: proj.title || "Untitled Project",
        role: access.role,
      });
      if (mongoose.Types.ObjectId.isValid(idStr)) {
        allowedObjectIds.push(new mongoose.Types.ObjectId(idStr));
      }
    }

    if (filterProjectId && !readableMap.has(filterProjectId)) {
      return NextResponse.json(
        { message: "Forbidden: You are not a member of this project" },
        { status: 403 }
      );
    }

    const query = {
      projectId: filterProjectId
        ? new mongoose.Types.ObjectId(filterProjectId)
        : { $in: allowedObjectIds },
    };

    if (filterAction && filterAction !== "all") {
      query.action = filterAction;
    }

    let logs = await AuditLog.find(query)
      .sort({ createdAt: -1 })
      .limit(300)
      .lean();

    if (q) {
      logs = logs.filter((entry) => {
        const hay = `${entry.actorEmail || ""} ${entry.targetEmail || ""} ${
          entry.taskTitle || ""
        } ${entry.projectTitle || ""} ${entry.details || ""} ${
          entry.action || ""
        }`.toLowerCase();
        return hay.includes(q);
      });
    }

    return NextResponse.json(
      {
        logs,
        projects: Array.from(readableMap.values()),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error fetching audit logs:", error);
    return NextResponse.json(
      { message: "Failed to load audit logs" },
      { status: 500 }
    );
  }
}

export async function POST() {
  return NextResponse.json(
    { message: "Audit logs are read-only and cannot be created directly." },
    { status: 405 }
  );
}

export async function PUT() {
  return NextResponse.json(
    { message: "Audit logs are immutable and cannot be modified." },
    { status: 405 }
  );
}

export async function PATCH() {
  return NextResponse.json(
    { message: "Audit logs are immutable and cannot be modified." },
    { status: 405 }
  );
}

export async function DELETE() {
  return NextResponse.json(
    { message: "Audit logs are immutable and cannot be deleted." },
    { status: 405 }
  );
}