import connectDB from "@/lib/db";
import Project from "@/models/Project";
import { getServerSession } from "next-auth";
import { authOptions } from "../../../auth/[...nextauth]/route"; 
import { NextResponse } from "next/server";
import { sendInviteEmail } from "@/lib/email"; // Import the helper

export async function POST(request, { params }) {
  const { id } = await params;
  const { email } = await request.json();

  try {
    await connectDB();
    const session = await getServerSession(authOptions);

    if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

    const project = await Project.findOne({ _id: id, owner: session.user.email });

    if (!project) {
        return NextResponse.json({ message: "Only the owner can invite members" }, { status: 403 });
    }

    if (!project.members.includes(email)) {
      project.members.push(email);
      await project.save();

      // ✅ SEND THE REAL EMAIL HERE
      await sendInviteEmail(email, session.user.name, project.title);
    }

    return NextResponse.json({ message: "Member invited & Email sent", members: project.members }, { status: 200 });

  } catch (error) {
    console.error(error);
    return NextResponse.json({ message: "Error inviting member" }, { status: 500 });
  }
}