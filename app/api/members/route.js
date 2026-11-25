import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Project from "@/models/Project";
import Task from "@/models/Task";
import {
  getRosterWithRoles,
  getUserProjectAccess,
} from "@/lib/projectPermissions";

function cleanEmail(val) {
  return String(val || "").toLowerCase().trim();
}

function isCompletedStage(stageName) {
  return /^(done|completed|complete|closed|finished)$/i.test(
    String(stageName || "").trim()
  );
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectMongoDB();

    const actorEmail = cleanEmail(session.user.email);
    const allProjects = await Project.find({}).lean();

    const accessibleProjects = allProjects.filter(
      (proj) => getUserProjectAccess(proj, actorEmail).canRead
    );

    const projectById = new Map();
    const idCandidates = [];

    for (const proj of accessibleProjects) {
      const strId = String(proj._id);
      projectById.set(strId, proj);
      idCandidates.push(strId);
      if (mongoose.Types.ObjectId.isValid(strId)) {
        idCandidates.push(new mongoose.Types.ObjectId(strId));
      }
    }

    const allTasks =
      idCandidates.length > 0
        ? await Task.find({ projectId: { $in: idCandidates } })
            .sort({ deadline: 1, createdAt: -1 })
            .lean()
        : [];

    const activeTasksByEmail = new Map();

    for (const task of allTasks) {
      const assignee = cleanEmail(task.assignedTo);
      if (!assignee) continue;

      const projIdStr = String(task.projectId || "");
      const proj = projectById.get(projIdStr);
      if (!proj) continue;

      if (isCompletedStage(task.status)) continue;

      const list = activeTasksByEmail.get(assignee) || [];
      list.push({
        taskId: String(task._id),
        title: task.title || "Untitled Task",
        status: task.status || "To Do",
        priority: task.priority || "Medium",
        deadline: task.deadline || null,
        projectId: projIdStr,
        projectTitle: proj.title || "Untitled Project",
      });
      activeTasksByEmail.set(assignee, list);
    }

    const peopleMap = new Map();
    const assignableProjects = [];

    for (const proj of accessibleProjects) {
      const projId = String(proj._id);
      const projTitle = proj.title || "Untitled Project";
      const access = getUserProjectAccess(proj, actorEmail);
      const roster = getRosterWithRoles(proj);

      if (access.canWrite) {
        assignableProjects.push({
          projectId: projId,
          projectTitle: projTitle,
          actorRole: access.role,
          steps:
            Array.isArray(proj.steps) && proj.steps.length > 0
              ? proj.steps
              : ["To Do", "In Progress", "Done"],
          roster,
        });
      }

      for (const member of roster) {
        if (!peopleMap.has(member.email)) {
          const memberActiveTasks = activeTasksByEmail.get(member.email) || [];
          peopleMap.set(member.email, {
            email: member.email,
            activeTasksCount: memberActiveTasks.length,
            isFree: memberActiveTasks.length === 0,
            activeTasks: memberActiveTasks,
            projects: [],
          });
        }

        peopleMap.get(member.email).projects.push({
          projectId: projId,
          projectTitle: projTitle,
          role: member.role,
          canActorAssignInProject:
            access.canWrite &&
            (access.role === "owner" ||
              access.role === "co-owner" ||
              (access.role === "admin" && member.role === "employee")),
        });
      }
    }

    const people = Array.from(peopleMap.values()).sort((a, b) => {
      if (a.isFree !== b.isFree) return a.isFree ? -1 : 1;
      return b.activeTasksCount - a.activeTasksCount || a.email.localeCompare(b.email);
    });

    return NextResponse.json(
      {
        people,
        assignableProjects,
        projectCount: accessibleProjects.length,
        freeCount: people.filter((p) => p.isFree).length,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error loading global members:", error);
    return NextResponse.json(
      { message: "Failed to load global members" },
      { status: 500 }
    );
  }
}