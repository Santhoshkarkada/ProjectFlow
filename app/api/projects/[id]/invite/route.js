import crypto from "crypto";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Project from "@/models/Project";
import { getUserProjectAccess, normalizeMember } from "@/lib/projectPermissions";
import { sendProjectInviteEmail } from "@/lib/email";

export async function POST(request, { params }) {
  const { id } = await params;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { email, role = "write" } = await request.json();
    const targetEmail = email?.toLowerCase().trim();
    const validRole = role === "read" ? "read" : "write";

    if (!targetEmail) {
      return NextResponse.json({ message: "Email is required" }, { status: 400 });
    }

    await connectMongoDB();

    const project = await Project.findById(id);
    if (!project) {
      return NextResponse.json({ message: "Project not found" }, { status: 404 });
    }

    const access = getUserProjectAccess(project, session.user.email);
    if (!access.isOwner) {
      return NextResponse.json(
        { message: "Only the project owner can invite members" },
        { status: 403 }
      );
    }

    if (project.owner.toLowerCase().trim() === targetEmail) {
      return NextResponse.json(
        { message: "Owner is already part of this project" },
        { status: 400 }
      );
    }

    const normalizedMembers = (project.members || []).map(normalizeMember);
    const alreadyMember = normalizedMembers.some((m) => m.email === targetEmail);
    if (alreadyMember) {
      return NextResponse.json(
        { message: "This user is already an active member of the project" },
        { status: 400 }
      );
    }

    const existingInvites = Array.isArray(project.pendingInvites)
      ? project.pendingInvites
      : [];

    const alreadyInvited = existingInvites.some(
      (inv) => inv.email?.toLowerCase().trim() === targetEmail
    );
    if (alreadyInvited) {
      return NextResponse.json(
        { message: "An invite has already been sent to this email" },
        { status: 400 }
      );
    }

    const token = crypto.randomBytes(24).toString("hex");
    const baseUrl = process.env.NEXTAUTH_URL || new URL(request.url).origin;
    const acceptUrl = `${baseUrl}/api/invites/accept?token=${token}`;

    await sendProjectInviteEmail({
      to: targetEmail,
      invitedBy: session.user.email.toLowerCase().trim(),
      projectTitle: project.title,
      role: validRole,
      acceptUrl,
    });

    project.members = normalizedMembers;
    project.pendingInvites = [
      ...existingInvites,
      {
        email: targetEmail,
        role: validRole,
        token,
        createdAt: new Date(),
      },
    ];

    await project.save();

    return NextResponse.json(
      {
        message: `Invite email sent to ${targetEmail}`,
        project,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error sending invite:", error);
    return NextResponse.json(
      { message: error.message || "Failed to send invite email" },
      { status: 500 }
    );
  }
}