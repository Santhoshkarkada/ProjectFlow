import connectDB from "@/lib/db";
import Task from "@/models/Task";
import Project from "@/models/Project";
import { getServerSession } from "next-auth";
import { authOptions } from "../../../../auth/[...nextauth]/route"; 
import { NextResponse } from "next/server";

// PUT: Update Task Status (To Do <-> Done)
export async function PUT(request, { params }) {
  const { taskId } = await params; // Await params in Next.js 15
  const { status } = await request.json();

  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

    // Update the task directly
    const updatedTask = await Task.findByIdAndUpdate(
      taskId,
      { status },
      { new: true } // Return the updated document
    );

    return NextResponse.json(updatedTask, { status: 200 });
  } catch (error) {
    return NextResponse.json({ message: "Error updating task" }, { status: 500 });
  }
}

// DELETE: Remove a task
export async function DELETE(request, { params }) {
  const { taskId } = await params;

  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

    await Task.findByIdAndDelete(taskId);

    return NextResponse.json({ message: "Task deleted" }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ message: "Error deleting task" }, { status: 500 });
  }
}