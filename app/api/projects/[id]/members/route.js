import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Project from "@/models/Project";
import { recordAuditLog } from "@/lib/auditLogger";
import {
  getRosterWithRoles,
  getUserProjectAccess,
  isValidAssignableRole,
  normalizeMember,
  normalizeRole,
} from "@/lib/projectPermissions";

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
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json(
      { members: getRosterWithRoles(project), currentUserRole: access.role },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error fetching project members:", error);
    return NextResponse.json(
      { message: "Failed to load members" },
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
    const project = await Project.findById(id).lean();
    if (!project) {
      return NextResponse.json({ message: "Project not found" }, { status: 404 });
    }

    const access = getUserProjectAccess(project, session.user.email);
    if (!access.canManageRoles) {
      return NextResponse.json(
        { message: "Only Owner or Co-Owner can change member roles" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const targetEmail = String(body.email || "").toLowerCase().trim();
    const nextRole = normalizeRole(body.role);

    if (!targetEmail) {
      return NextResponse.json(
        { message: "Member email is required" },
        { status: 400 }
      );
    }

    const ownerEmail = String(project.ownerEmail || "").toLowerCase().trim();
    if (targetEmail === ownerEmail) {
      return NextResponse.json(
        { message: "Project owner role cannot be changed" },
        { status: 400 }
      );
    }

    if (!isValidAssignableRole(nextRole)) {
      return NextResponse.json(
        { message: "Role must be co-owner, admin, or employee" },
        { status: 400 }
      );
    }

    const currentMembers = Array.isArray(project.members)
      ? project.members
      : [];

    let previousRole = null;
    let updatedExisting = false;
    const normalizedMembers = [];

    for (const m of currentMembers) {
      const norm = normalizeMember(m, ownerEmail);
      if (!norm || norm.email === ownerEmail) continue;

      if (norm.email === targetEmail) {
        previousRole = norm.role;
        updatedExisting = true;
        normalizedMembers.push({ email: norm.email, role: nextRole });
      } else {
        normalizedMembers.push({ email: norm.email, role: norm.role });
      }
    }

    if (!updatedExisting) {
      normalizedMembers.push({ email: targetEmail, role: nextRole });
    }

    const updatedProject = await Project.findByIdAndUpdate(
      id,
      { $set: { members: normalizedMembers } },
      { new: true, runValidators: false, lean: true }
    );

    await recordAuditLog({
      project: updatedProject,
      actorEmail: session.user.email,
      actorRole: access.role,
      action: "member_role_updated",
      targetEmail,
      details: updatedExisting
        ? `Changed ${targetEmail} role from ${previousRole} to ${nextRole}`
        : `Added ${targetEmail} with role ${nextRole}`,
      metadata: {
        previousRole: previousRole || "none",
        nextRole,
        isNewMember: !updatedExisting,
      },
    });

    return NextResponse.json(
      {
        project: updatedProject,
        members: getRosterWithRoles(updatedProject),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error updating member role:", error);
    return NextResponse.json(
      { message: error?.message || "Failed to update role" },
      { status: 500 }
    );
  }
}