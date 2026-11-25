import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Project from "@/models/Project";
import Task from "@/models/Task";
import { getUserProjectAccess } from "@/lib/projectPermissions";

export async function PUT(request, { params }) {
  const { id, taskId } = await params;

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
    if (!access.canWrite) {
      return NextResponse.json(
        { message: "Read-only members cannot update tasks" },
        { status: 403 }
      );
    }

    const updates = await request.json();
    const allowedUpdates = {};

    if (typeof updates.title === "string") {
      allowedUpdates.title = updates.title.trim();
    }
    if (typeof updates.description === "string") {
      allowedUpdates.description = updates.description.trim();
    }
    if (typeof updates.step === "string" && project.steps.includes(updates.step)) {
      allowedUpdates.step = updates.step;
    }
    if (typeof updates.assignee === "string") {
      allowedUpdates.assignee = updates.assignee.trim();
    }
    if (updates.progress !== undefined) {
      allowedUpdates.progress = Math.max(0, Math.min(100, Number(updates.progress) || 0));
    }

    const updatedTask = await Task.findOneAndUpdate(
      { _id: taskId, projectId: id },
      allowedUpdates,
      { new: true }
    );

    if (!updatedTask) {
      return NextResponse.json({ message: "Task not found" }, { status: 404 });
    }

    return NextResponse.json(updatedTask, { status: 200 });
  } catch (error) {
    console.error("Error updating task:", error);
    return NextResponse.json({ message: "Error updating task" }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { id, taskId } = await params;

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
    if (!access.canWrite) {
      return NextResponse.json(
        { message: "Read-only members cannot delete tasks" },
        { status: 403 }
      );
    }

    const deleted = await Task.findOneAndDelete({ _id: taskId, projectId: id });
    if (!deleted) {
      return NextResponse.json({ message: "Task not found" }, { status: 404 });
    }

    return NextResponse.json({ message: "Task deleted" }, { status: 200 });
  } catch (error) {
    console.error("Error deleting task:", error);
    return NextResponse.json({ message: "Error deleting task" }, { status: 500 });
  }
}