import connectDB from "@/lib/db";
import Project from "@/models/Project";
import { getServerSession } from "next-auth";
import { authOptions } from "../auth/[...nextauth]/route"; 
import { NextResponse } from "next/server";

// ✅ GET: Fetch projects (Your own + Ones you are invited to)
export async function GET(req) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const userEmail = session.user.email;

    // Logic: Find projects where I am the Owner OR I am in the Members list
    const projects = await Project.find({
      $or: [
        { owner: userEmail },
        { members: userEmail }
      ]
    }).sort({ createdAt: -1 });

    return NextResponse.json(projects);
  } catch (error) {
    return NextResponse.json({ message: "Error fetching projects" }, { status: 500 });
  }
}

// ✅ POST: Create a new project (THIS WAS MISSING)
export async function POST(req) {
  try {
    const { title, description } = await req.json();
    await connectDB();
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    // Create the project linked to the user's email
    await Project.create({
      title,
      description,
      owner: session.user.email,
      members: [] // Start with no team members
    });

    return NextResponse.json({ message: "Project Created" }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ message: "Error creating project" }, { status: 500 });
  }
}