import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Project from "@/models/Project";
import { getRosterWithRoles, getUserProjectAccess } from "@/lib/projectPermissions";

export async function GET(_request, { params }) {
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
      return NextResponse.json(
        {
          message: "Forbidden",
          signedInAs: session.user.email,
          projectOwner: project.ownerEmail || null,
        },
        { status: 403 }
      );
    }

    return NextResponse.json(
      {
        project,
        roster: getRosterWithRoles(project),
        currentUserRole: access.role,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error loading project:", error);
    return NextResponse.json(
      { message: "Failed to load project" },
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
    if (!access.canManageRoles) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    if (typeof body.title === "string" && body.title.trim()) {
      project.title = body.title.trim();
    }
    if (typeof body.description === "string") {
      project.description = body.description.trim();
    }
    if (Array.isArray(body.steps) && body.steps.length > 0) {
      project.steps = body.steps.map((s) => String(s).trim()).filter(Boolean);
    }

    await project.save();

    return NextResponse.json(
      {
        project,
        roster: getRosterWithRoles(project),
        currentUserRole: access.role,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error updating project:", error);
    return NextResponse.json(
      { message: "Failed to update project" },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, { params }) {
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
    if (!access.isOwner) {
      return NextResponse.json(
        { message: "Only the project owner can delete the project" },
        { status: 403 }
      );
    }

    await Project.findByIdAndDelete(id);
    return NextResponse.json({ deletedProjectId: id }, { status: 200 });
  } catch (error) {
    console.error("Error deleting project:", error);
    return NextResponse.json(
      { message: "Failed to delete project" },
      { status: 500 }
    );
  }
}