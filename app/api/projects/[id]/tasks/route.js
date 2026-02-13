import connectDB from "@/lib/db";
import Task from "@/models/Task";
import Project from "@/models/Project";
import { getServerSession } from "next-auth";
import { authOptions } from "../../../auth/[...nextauth]/route"; 
import { NextResponse } from "next/server";

// GET: Fetch all tasks (Owner OR Member)
export async function GET(request, { params }) {
  const { id } = await params;

  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

    const userEmail = session.user.email;

    // ✅ FIX: Check if user is Owner OR a Member
    const project = await Project.findOne({ 
      _id: id, 
      $or: [
        { owner: userEmail },
        { members: userEmail }
      ]
    });
    
    if (!project) {
        return NextResponse.json({ message: "Access denied" }, { status: 403 });
    }

    const tasks = await Task.find({ projectId: id }).sort({ createdAt: -1 });
    return NextResponse.json(tasks);

  } catch (error) {
    return NextResponse.json({ message: "Error loading tasks" }, { status: 500 });
  }
}

// POST: Create a new task (Owner OR Member)
export async function POST(request, { params }) {
  const { id } = await params;
  const { title, status } = await request.json();

  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

    const userEmail = session.user.email;

    // ✅ FIX: Check if user is Owner OR a Member
    const project = await Project.findOne({ 
      _id: id, 
      $or: [
        { owner: userEmail },
        { members: userEmail }
      ]
    });

    if (!project) return NextResponse.json({ message: "Access denied" }, { status: 403 });

    const newTask = await Task.create({
      title,
      status: status || "To Do",
      projectId: id
    });

    return NextResponse.json(newTask, { status: 201 });

  } catch (error) {
    return NextResponse.json({ message: "Error creating task" }, { status: 500 });
  }
}