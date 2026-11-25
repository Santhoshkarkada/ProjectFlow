import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Project from "@/models/Project";
import { normalizeMember } from "@/lib/projectPermissions";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const email = session.user.email.toLowerCase().trim();
    await connectMongoDB();

    // Auto-migrate any legacy string entries in `members` so other routes don't hit CastError
    const legacyProjects = await Project.collection
      .find({ members: { $type: "string" } })
      .toArray();

    for (const proj of legacyProjects) {
      const migratedMembers = (proj.members || [])
        .map(normalizeMember)
        .filter(Boolean);

      await Project.collection.updateOne(
        { _id: proj._id },
        { $set: { members: migratedMembers } }
      );
    }

    const rawProjects = await Project.find({
      $or: [
        { owner: email },
        { "members.email": email },
      ],
    })
      .sort({ createdAt: -1 })
      .lean();

    const projects = rawProjects.map((proj) => ({
      ...proj,
      members: (proj.members || []).map(normalizeMember).filter(Boolean),
    }));

    return NextResponse.json(projects, { status: 200 });
  } catch (error) {
    console.error("Error fetching projects:", error);
    return NextResponse.json({ message: "Error fetching projects" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { title, description, steps } = await request.json();

    if (!title?.trim() || !description?.trim()) {
      return NextResponse.json(
        { message: "Title and description are required" },
        { status: 400 }
      );
    }

    const cleanSteps =
      Array.isArray(steps) && steps.length > 0
        ? steps.map((s) => String(s).trim()).filter(Boolean)
        : ["To Do", "In Progress", "Done"];

    await connectMongoDB();

    const project = await Project.create({
      title: title.trim(),
      description: description.trim(),
      owner: session.user.email.toLowerCase().trim(),
      steps: cleanSteps,
      members: [],
    });

    return NextResponse.json(project, { status: 201 });
  } catch (error) {
    console.error("Error creating project:", error);
    return NextResponse.json({ message: "Error creating project" }, { status: 500 });
  }
}