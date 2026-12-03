import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Project from "@/models/Project";

let TaskModel = null;
try {
  TaskModel = (await import("@/models/Task")).default;
} catch {
  TaskModel = null;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizePhases(rawPhases) {
  if (!Array.isArray(rawPhases)) {
    return ["Phase 1: Planning", "Phase 2: Execution", "Phase 3: Review"];
  }
  const seen = new Set();
  const cleaned = [];
  for (const item of rawPhases) {
    const label = String(item || "").trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(label);
    }
  }
  return cleaned.length > 0
    ? cleaned
    : ["Phase 1: Planning", "Phase 2: Execution", "Phase 3: Review"];
}

export async function GET() {
  try {
    await connectMongoDB();
    const session = await getServerSession(authOptions);
    const email = session?.user?.email?.toLowerCase().trim();

    if (!email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const emailRegex = new RegExp(`^${escapeRegex(email)}$`, "i");

    const projects = await Project.find({
      $or: [
        { ownerEmail: emailRegex },
        { createdBy: emailRegex },
        { owner: emailRegex },
        { userEmail: emailRegex },
        { creatorEmail: emailRegex },
        { "members.email": emailRegex },
        { memberEmails: emailRegex },
      ],
    })
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ projects }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to load projects" },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  try {
    await connectMongoDB();
    const session = await getServerSession(authOptions);
    const ownerEmail = session?.user?.email?.toLowerCase().trim();
    const ownerName = session?.user?.name?.trim() || ownerEmail;

    if (!ownerEmail) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const title = String(body.title || body.name || "").trim();
    if (!title) {
      return NextResponse.json(
        { message: "Project title is required" },
        { status: 400 }
      );
    }

    const phases = normalizePhases(body.phases);

    const initialMembers = [
      {
        email: ownerEmail,
        name: ownerName,
        role: "OWNER",
        status: "ACTIVE",
      },
    ];

    const project = await Project.create({
      title,
      name: title,
      description: String(body.description || "").trim(),
      ownerEmail,
      createdBy: ownerEmail,
      members: initialMembers,
      memberEmails: [ownerEmail],
      phases,
    });

    if (TaskModel && Array.isArray(body.starterTasks) && body.starterTasks.length > 0) {
      const validStatuses = new Set(phases);
      const docs = body.starterTasks
        .map((t) => {
          const taskTitle = String(t?.title || "").trim();
          if (!taskTitle) return null;
          const status = validStatuses.has(t?.status) ? t.status : phases[0];
          return {
            projectId: project._id,
            title: taskTitle,
            status,
            priority: String(t?.priority || "MEDIUM").toUpperCase(),
            assigneeEmail: ownerEmail,
            createdBy: ownerEmail,
          };
        })
        .filter(Boolean);

      if (docs.length > 0) {
        await TaskModel.insertMany(docs);
      }
    }

    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to create project" },
      { status: 500 }
    );
  }
}