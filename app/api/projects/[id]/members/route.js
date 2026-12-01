import mongoose from "mongoose";
import nodemailer from "nodemailer";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Project from "@/models/Project";
import User from "@/models/User";
import Task from "@/models/Task";
import AuditLog from "@/models/AuditLog";

function normalizeEmail(val) {
  return String(val || "").toLowerCase().trim();
}

function normalizeRoleKey(val) {
  return String(val || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

function getUserProjectRole(project, email, userId = "") {
  const clean = normalizeEmail(email);
  const uid = String(userId || "").trim();
  if (!clean || !project) return "MEMBER";

  const ownerCandidates = [
    project.ownerEmail,
    project.createdBy,
    project.owner,
    project.userEmail,
    project.creatorEmail,
  ]
    .map(normalizeEmail)
    .filter(Boolean);

  if (ownerCandidates.includes(clean)) {
    return "OWNER";
  }

  const ownerIdCandidates = [
    project.ownerId,
    project.userId,
    project.createdById,
  ]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

  if (uid && ownerIdCandidates.includes(uid)) {
    return "OWNER";
  }

  if (
    ownerCandidates.length === 0 &&
    ownerIdCandidates.length === 0 &&
    (!Array.isArray(project.members) || project.members.length === 0)
  ) {
    return "OWNER";
  }

  const found = (project.members || []).find(
    (m) => normalizeEmail(m?.email) === clean
  );
  return found?.role || "MEMBER";
}

function canManageMembers(role) {
  const k = normalizeRoleKey(role);
  return ["OWNER", "COOWNER", "ADMIN"].includes(k);
}

function resolveValidRoleValue(requestedRole, schemaEnumValues = []) {
  const reqKey = normalizeRoleKey(requestedRole);

  const preferredByKey = {
    OWNER: ["OWNER", "Owner", "owner"],
    COOWNER: ["CO_OWNER", "CO-OWNER", "Co-Owner", "COOWNER", "ADMIN"],
    ADMIN: ["ADMIN", "CO_OWNER", "Co-Owner", "OWNER"],
    MEMBER: ["MEMBER", "EMPLOYEE", "Member", "Employee"],
    EMPLOYEE: ["EMPLOYEE", "MEMBER", "Employee", "Member"],
  };

  const candidates = preferredByKey[reqKey] || [
    requestedRole,
    "MEMBER",
    "EMPLOYEE",
  ];

  if (Array.isArray(schemaEnumValues) && schemaEnumValues.length > 0) {
    for (const cand of candidates) {
      if (schemaEnumValues.includes(cand)) return cand;
    }
    const matchedByNorm = schemaEnumValues.find(
      (ev) => normalizeRoleKey(ev) === reqKey
    );
    if (matchedByNorm) return matchedByNorm;
    return schemaEnumValues[schemaEnumValues.length - 1];
  }

  return candidates[0];
}

async function sendProjectInviteEmail({
  toEmail,
  invitedBy,
  projectId,
  projectTitle,
  role,
}) {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  if (!user || !pass) {
    return {
      emailSent: false,
      emailError: "EMAIL_USER or EMAIL_PASS is missing in .env",
    };
  }

  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || 587);

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const baseUrl = (
    process.env.NEXTAUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const projectUrl = `${baseUrl}/dashboard/projects/${projectId}`;
  const fromAddress = process.env.EMAIL_FROM || `"ProjectFlow" <${user}>`;

  await transporter.sendMail({
    from: fromAddress,
    to: toEmail,
    subject: `You've been invited to "${projectTitle}" on ProjectFlow`,
    text: [
      `Hi,`,
      ``,
      `${invitedBy} invited you to join "${projectTitle}" as ${role}.`,
      `Open the project board: ${projectUrl}`,
    ].join("\n"),
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #0f172a;">
        <h2>ProjectFlow Invitation</h2>
        <p><strong>${invitedBy}</strong> invited you to join <strong>${projectTitle}</strong> with role <strong>${role}</strong>.</p>
        <p>
          <a href="${projectUrl}" style="display: inline-block; padding: 10px 16px; background: #4f46e5; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">
            Open Project Board
          </a>
        </p>
      </div>
    `,
  });

  return { emailSent: true, emailError: "" };
}

export async function GET(req, context) {
  try {
    await connectMongoDB();
    const session = await getServerSession(authOptions);
    const currentEmail = normalizeEmail(session?.user?.email);

    if (!currentEmail) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const params = await context.params;
    const projectId = String(params?.id || params?.projectId || "").trim();

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      return NextResponse.json({ message: "Invalid project ID" }, { status: 400 });
    }

    const project = await Project.findById(projectId).lean();
    if (!project) {
      return NextResponse.json({ message: "Project not found" }, { status: 404 });
    }

    const rosterMap = new Map();
    const ownerEmail = normalizeEmail(
      project.ownerEmail ||
        project.createdBy ||
        project.owner ||
        project.userEmail ||
        project.creatorEmail
    );

    if (ownerEmail) {
      rosterMap.set(ownerEmail, {
        email: ownerEmail,
        name: ownerEmail.split("@")[0],
        role: "OWNER",
        status: "ACTIVE",
        assignedTasks: [],
      });
    }

    for (const m of project.members || []) {
      const memEmail = normalizeEmail(m?.email);
      if (!memEmail) continue;
      const existing = rosterMap.get(memEmail);
      rosterMap.set(memEmail, {
        email: memEmail,
        name:
          String(m?.name || "").trim() || existing?.name || memEmail.split("@")[0],
        role:
          m?.role ||
          existing?.role ||
          (memEmail === ownerEmail ? "OWNER" : "MEMBER"),
        status: m?.status || "ACTIVE",
        assignedTasks: [],
      });
    }

    for (const rawEmail of project.memberEmails || []) {
      const memEmail = normalizeEmail(rawEmail);
      if (!memEmail) continue;
      if (!rosterMap.has(memEmail)) {
        rosterMap.set(memEmail, {
          email: memEmail,
          name: memEmail.split("@")[0],
          role: memEmail === ownerEmail ? "OWNER" : "MEMBER",
          status: "ACTIVE",
          assignedTasks: [],
        });
      }
    }

    const projectObjectId = new mongoose.Types.ObjectId(projectId);
    const projectTasks = await Task.find({
      $or: [{ projectId: projectObjectId }, { projectId: String(projectId) }],
    })
      .sort({ createdAt: -1 })
      .lean();

    for (const task of projectTasks) {
      const taskPid = String(task.projectId || "");
      if (taskPid !== projectId) continue;

      const assignee = normalizeEmail(
        task.assigneeEmail ||
          task.assignee ||
          task.assignedTo ||
          task.memberEmail
      );
      if (!assignee || !rosterMap.has(assignee)) continue;

      rosterMap.get(assignee).assignedTasks.push({
        _id: String(task._id),
        title: task.title || task.name || "Untitled Task",
        status: task.status || task.stage || "Phase 1: Planning",
        priority: task.priority || "Medium",
        deadline: task.deadline || task.dueDate || null,
      });
    }

    const emails = Array.from(rosterMap.keys());
    if (emails.length > 0) {
      const users = await User.find({ email: { $in: emails } })
        .select("email name")
        .lean();
      for (const u of users) {
        const uEmail = normalizeEmail(u.email);
        if (rosterMap.has(uEmail) && u.name) {
          rosterMap.get(uEmail).name = u.name;
        }
      }
    }

    const members = Array.from(rosterMap.values());
    return NextResponse.json(
      {
        projectId: String(project._id),
        projectTitle: project.title || project.name || "Project",
        members,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to load project members" },
      { status: 500 }
    );
  }
}

export async function POST(req, context) {
  try {
    await connectMongoDB();
    const session = await getServerSession(authOptions);
    const actorEmail = normalizeEmail(session?.user?.email);
    const actorId = session?.user?.id ? String(session.user.id).trim() : "";

    if (!actorEmail) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const params = await context.params;
    const projectId = String(params?.id || params?.projectId || "").trim();

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      return NextResponse.json({ message: "Invalid project ID" }, { status: 400 });
    }

    const project = await Project.findById(projectId);
    if (!project) {
      return NextResponse.json({ message: "Project not found" }, { status: 404 });
    }

    const actorRole = getUserProjectRole(project, actorEmail, actorId);
    if (!canManageMembers(actorRole)) {
      return NextResponse.json(
        {
          message: `Only Project Owner or Co-Owner can add members (detected role: ${actorRole} for ${actorEmail})`,
        },
        { status: 403 }
      );
    }

    if (!project.ownerEmail && actorRole === "OWNER") {
      project.ownerEmail = actorEmail;
      if (!project.createdBy) {
        project.createdBy = actorEmail;
      }
    }

    const body = await req.json();
    const memberEmail = normalizeEmail(body.email);

    if (!memberEmail || !memberEmail.includes("@")) {
      return NextResponse.json(
        { message: "Valid member email is required" },
        { status: 400 }
      );
    }

    const enumValues =
      Project.schema.path("members.role")?.enumValues ||
      Project.schema.path("members")?.schema?.path("role")?.enumValues ||
      [];

    const role = resolveValidRoleValue(body.role, enumValues);

    const existingUser = await User.findOne({ email: memberEmail }).lean();
    const memberName =
      String(body.name || "").trim() ||
      existingUser?.name ||
      memberEmail.split("@")[0];

    const currentMembers = Array.isArray(project.members) ? project.members : [];
    const idx = currentMembers.findIndex(
      (m) => normalizeEmail(m?.email) === memberEmail
    );

    const prevRole = idx !== -1 ? currentMembers[idx]?.role || "" : "";

    if (idx !== -1) {
      currentMembers[idx] = {
        ...currentMembers[idx],
        email: memberEmail,
        name: memberName,
        role,
        status: "ACTIVE",
      };
    } else {
      currentMembers.push({
        email: memberEmail,
        name: memberName,
        role,
        status: "ACTIVE",
      });
    }

    project.members = currentMembers;

    const emailSet = new Set(
      (project.memberEmails || []).map(normalizeEmail).filter(Boolean)
    );
    emailSet.add(memberEmail);
    if (project.ownerEmail) {
      emailSet.add(normalizeEmail(project.ownerEmail));
    }
    project.memberEmails = Array.from(emailSet);

    await project.save();

    try {
      const detailText =
        idx !== -1 && prevRole && prevRole !== role
          ? `Changed role for ${memberEmail} from ${prevRole} to ${role}`
          : `Added ${memberEmail} to project with role ${role}`;

      await AuditLog.create({
        projectId: new mongoose.Types.ObjectId(projectId),
        projectTitle: project.title || project.name || "Project",
        taskTitle: memberEmail,
        action: idx !== -1 ? "MEMBER_ROLE_UPDATED" : "MEMBER_ADDED",
        detail: detailText,
        message: detailText,
        targetEmail: memberEmail,
        role,
        actorEmail,
      });
    } catch (auditErr) {
      console.error("Member AuditLog error:", auditErr?.message || auditErr);
    }

    let emailStatus = { emailSent: false, emailError: "" };
    try {
      emailStatus = await sendProjectInviteEmail({
        toEmail: memberEmail,
        invitedBy: session?.user?.name || actorEmail,
        projectId: String(project._id),
        projectTitle: project.title || project.name || "Project",
        role,
      });
    } catch (mailErr) {
      emailStatus = {
        emailSent: false,
        emailError: mailErr?.message || "Failed to send invite email",
      };
    }

    return NextResponse.json(
      {
        member: {
          email: memberEmail,
          name: memberName,
          role,
          status: "ACTIVE",
        },
        ...emailStatus,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to add member" },
      { status: 500 }
    );
  }
}