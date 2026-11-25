import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Project from "@/models/Project";
import { normalizeMember } from "@/lib/projectPermissions";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token");

    if (!token) {
      return NextResponse.json({ message: "Missing invite token" }, { status: 400 });
    }

    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      const loginUrl = new URL("/auth/login", request.url);
      loginUrl.searchParams.set("callbackUrl", `/api/invites/accept?token=${token}`);
      return NextResponse.redirect(loginUrl);
    }

    await connectMongoDB();

    const project = await Project.findOne({ "pendingInvites.token": token });
    if (!project) {
      return NextResponse.json(
        { message: "This invite link is invalid or has already been used" },
        { status: 404 }
      );
    }

    const invite = project.pendingInvites.find((item) => item.token === token);
    const sessionEmail = session.user.email.toLowerCase().trim();
    const invitedEmail = (invite.email || "").toLowerCase().trim();

    if (invitedEmail !== sessionEmail) {
      return NextResponse.json(
        {
          message: `This invitation was sent to ${invitedEmail}. Please sign in with ${invitedEmail} to accept it.`,
        },
        { status: 403 }
      );
    }

    const normalizedMembers = (project.members || []).map(normalizeMember);
    const alreadyMember = normalizedMembers.some((m) => m.email === sessionEmail);

    if (!alreadyMember) {
      normalizedMembers.push({
        email: sessionEmail,
        role: invite.role === "read" ? "read" : "write",
      });
    }

    project.members = normalizedMembers;
    project.pendingInvites = project.pendingInvites.filter(
      (item) => item.token !== token
    );

    await project.save();

    return NextResponse.redirect(
      new URL(`/dashboard/projects/${project._id}`, request.url)
    );
  } catch (error) {
    console.error("Error accepting invite:", error);
    return NextResponse.json(
      { message: "Failed to accept invitation" },
      { status: 500 }
    );
  }
}