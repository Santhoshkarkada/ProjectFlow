import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Project from "@/models/Project";
import Task from "@/models/Task";
import User from "@/models/User";

function normalizeEmail(val) {
  return String(val || "").toLowerCase().trim();
}

function isCompleted(status) {
  return /^(done|completed|complete|closed|finished)$/i.test(
    String(status || "").trim()
  );
}

export async function GET(req) {
  try {
    await connectMongoDB();
    const session = await getServerSession(authOptions);
    const currentEmail = normalizeEmail(session?.user?.email);

    if (!currentEmail) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const rawProjectId = String(searchParams.get("projectId") || "").trim();
    const scopeParam = String(searchParams.get("scope") || "")
      .toLowerCase()
      .trim();

    const hasValidProjectId =
      rawProjectId &&
      rawProjectId !== "all" &&
      rawProjectId !== "undefined" &&
      rawProjectId !== "null" &&
      mongoose.Types.ObjectId.isValid(rawProjectId);

    const isProjectScope =
      scopeParam !== "account" &&
      scopeParam !== "all" &&
      Boolean(hasValidProjectId);

    const projectFilter = isProjectScope
      ? { _id: new mongoose.Types.ObjectId(rawProjectId) }
      : {
          $or: [
            { ownerEmail: currentEmail },
            { createdBy: currentEmail },
            { owner: currentEmail },
            { userEmail: currentEmail },
            { creatorEmail: currentEmail },
            { "members.email": currentEmail },
            { memberEmails: currentEmail },
          ],
        };

    const projects = await Project.find(projectFilter).lean();

    if (!projects.length) {
      return NextResponse.json(
        {
          scope: isProjectScope ? "project" : "account",
          members: [],
          people: [],
        },
        { status: 200 }
      );
    }

    if (isProjectScope) {
      const proj = projects[0];
      const allowedEmails = new Set(
        [
          proj.ownerEmail,
          proj.createdBy,
          proj.owner,
          proj.userEmail,
          proj.creatorEmail,
          ...(proj.memberEmails || []),
          ...(proj.members || []).map((m) => m?.email),
        ]
          .map(normalizeEmail)
          .filter(Boolean)
      );

      if (!allowedEmails.has(currentEmail)) {
        return NextResponse.json({ message: "Forbidden" }, { status: 403 });
      }
    }

    const projectMap = new Map();
    const projectObjectIds = [];
    const projectStringIds = [];
    const memberMap = new Map();

    const setProjectRole = (
      entry,
      projectInfo,
      role = "MEMBER",
      forceOverwrite = false
    ) => {
      if (!entry || !projectInfo?.id) return;
      if (!Array.isArray(entry.projectRoles)) {
        entry.projectRoles = [];
      }
      const existingIdx = entry.projectRoles.findIndex(
        (pr) => pr.projectId === projectInfo.id
      );
      if (existingIdx === -1) {
        entry.projectRoles.push({
          projectId: projectInfo.id,
          projectTitle: projectInfo.title || "Project",
          role: role || "MEMBER",
        });
      } else if (forceOverwrite && role) {
        entry.projectRoles[existingIdx].role = role;
      }
    };

    const ensureMember = (
      email,
      name = "",
      role = "MEMBER",
      projectInfo = null,
      forceRoleOverwrite = false
    ) => {
      const clean = normalizeEmail(email);
      if (!clean) return null;

      if (!memberMap.has(clean)) {
        memberMap.set(clean, {
          email: clean,
          name: String(name || "").trim() || clean.split("@")[0],
          role: role || "MEMBER",
          projectRoles: [],
          activeTasks: [],
          tasks: [],
          projectIds: [],
          projectTitles: [],
        });
      }

      const entry = memberMap.get(clean);
      if (name && (!entry.name || entry.name === clean.split("@")[0])) {
        entry.name = String(name).trim();
      }
      if (role && entry.role === "MEMBER" && role !== "MEMBER") {
        entry.role = role;
      }
      if (projectInfo) {
        if (!entry.projectIds.includes(projectInfo.id)) {
          entry.projectIds.push(projectInfo.id);
        }
        if (
          projectInfo.title &&
          !entry.projectTitles.includes(projectInfo.title)
        ) {
          entry.projectTitles.push(projectInfo.title);
        }
        setProjectRole(entry, projectInfo, role, forceRoleOverwrite);
      }
      return entry;
    };

    for (const proj of projects) {
      const pidStr = String(proj._id);
      const pTitle = proj.title || proj.name || "Project";
      const pMeta = { id: pidStr, title: pTitle };

      projectMap.set(pidStr, proj);
      projectObjectIds.push(proj._id);
      projectStringIds.push(pidStr);

      const ownerEmail = normalizeEmail(
        proj.ownerEmail ||
          proj.createdBy ||
          proj.owner ||
          proj.userEmail ||
          proj.creatorEmail
      );
      if (ownerEmail) {
        ensureMember(ownerEmail, "", "OWNER", pMeta, true);
      }

      for (const m of proj.members || []) {
        const memEmail = normalizeEmail(m?.email);
        if (!memEmail) continue;
        const resolvedRole =
          m?.role || (memEmail === ownerEmail ? "OWNER" : "MEMBER");
        ensureMember(
          memEmail,
          m?.name || "",
          resolvedRole,
          pMeta,
          memEmail === ownerEmail
        );
      }

      for (const rawEmail of proj.memberEmails || []) {
        const memEmail = normalizeEmail(rawEmail);
        if (!memEmail) continue;
        ensureMember(
          memEmail,
          "",
          memEmail === ownerEmail ? "OWNER" : "MEMBER",
          pMeta,
          false
        );
      }
    }

    const allTasks = await Task.find({
      $or: [
        { projectId: { $in: projectObjectIds } },
        { projectId: { $in: projectStringIds } },
      ],
    })
      .sort({ createdAt: -1 })
      .lean();

    for (const task of allTasks) {
      const assignee = normalizeEmail(
        task.assigneeEmail ||
          task.assignee ||
          task.assignedTo ||
          task.memberEmail
      );
      if (!assignee) continue;

      const pidStr = String(task.projectId || "");
      const proj = projectMap.get(pidStr);
      const pTitle =
        task.projectTitle || proj?.title || proj?.name || "Project";

      if (isProjectScope && !memberMap.has(assignee)) {
        continue;
      }

      const person = ensureMember(assignee, "", "MEMBER", {
        id: pidStr,
        title: pTitle,
      });

      const taskItem = {
        taskId: String(task._id),
        title: task.title || task.name || "Untitled Task",
        status: task.status || task.stage || "Phase 1: Planning",
        priority: task.priority || "Medium",
        deadline: task.deadline || task.dueDate || null,
        projectId: pidStr,
        projectTitle: pTitle,
      };

      person.tasks.push(taskItem);
      if (!isCompleted(taskItem.status)) {
        person.activeTasks.push(taskItem);
      }
    }

    const emails = Array.from(memberMap.keys());
    if (emails.length > 0) {
      const users = await User.find({ email: { $in: emails } })
        .select("email name")
        .lean();
      for (const u of users) {
        const uEmail = normalizeEmail(u.email);
        if (memberMap.has(uEmail) && u.name) {
          memberMap.get(uEmail).name = u.name;
        }
      }
    }

    const people = Array.from(memberMap.values()).map((person) => ({
      ...person,
      projectsCount: person.projectIds.length,
      activeTaskCount: person.activeTasks.length,
      totalTaskCount: person.tasks.length,
    }));

    return NextResponse.json(
      {
        scope: isProjectScope ? "project" : "account",
        members: people,
        people,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to load members" },
      { status: 500 }
    );
  }
}