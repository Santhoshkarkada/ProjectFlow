import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Project from "@/models/Project";

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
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
      phases:
        Array.isArray(body.phases) && body.phases.length > 0
          ? body.phases
          : ["Phase 1: Planning", "Phase 2: Execution", "Phase 3: Review"],
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to create project" },
      { status: 500 }
    );
  }
}