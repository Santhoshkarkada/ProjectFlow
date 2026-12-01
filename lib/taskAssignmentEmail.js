import nodemailer from "nodemailer";

function normalizeEmail(val) {
  return String(val || "").toLowerCase().trim();
}

function formatDeadline(deadlineVal) {
  if (!deadlineVal) return "No deadline set";
  const d = new Date(deadlineVal);
  if (Number.isNaN(d.getTime())) return String(deadlineVal);
  return d.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createMailTransport() {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  if (!user || !pass) {
    return {
      error: "EMAIL_USER or EMAIL_PASS is missing in .env",
      transporter: null,
      user: "",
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

  return { error: "", transporter, user };
}

export async function sendTaskAssignmentEmail({
  toEmail,
  assignedBy,
  projectId,
  projectTitle,
  taskTitle,
  taskDescription = "",
  status = "Phase 1: Planning",
  priority = "Medium",
  deadline = null,
}) {
  const recipient = normalizeEmail(toEmail);
  if (!recipient || !recipient.includes("@")) {
    return { emailSent: false, emailError: "Invalid assignee email" };
  }

  const { error, transporter, user } = createMailTransport();
  if (error || !transporter) {
    return { emailSent: false, emailError: error };
  }

  const baseUrl = (
    process.env.NEXTAUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

  const projectUrl = projectId
    ? `${baseUrl}/dashboard/projects/${encodeURIComponent(String(projectId))}`
    : `${baseUrl}/dashboard/projects`;

  const fromAddress = process.env.EMAIL_FROM || `"ProjectFlow" <${user}>`;
  const cleanProject = projectTitle || "Project";
  const cleanTitle = taskTitle || "Untitled Task";
  const cleanDesc =
    String(taskDescription || "").trim() || "No description provided";
  const cleanAssigner = assignedBy || "ProjectFlow";
  const cleanDeadline = formatDeadline(deadline);

  const subject = `[${cleanProject}] New Task Assigned: ${cleanTitle}`;

  const text = [
    `Hi ${recipient},`,
    ``,
    `A new task has been assigned to you on ProjectFlow.`,
    ``,
    `Assigned To: ${recipient}`,
    `Assigned By: ${cleanAssigner}`,
    `Project: ${cleanProject}`,
    `Task / Work: ${cleanTitle}`,
    `Description: ${cleanDesc}`,
    `Priority: ${priority || "Medium"}`,
    `Stage / Status: ${status || "Phase 1: Planning"}`,
    `Deadline: ${cleanDeadline}`,
    ``,
    `Open Project Board: ${projectUrl}`,
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #0f172a; max-width: 600px;">
      <h2 style="margin-bottom: 8px; color: #1e293b;">New Task Assigned</h2>
      <p style="margin-top: 0; color: #475569;">
        <strong>${escapeHtml(cleanAssigner)}</strong> assigned a task to <strong>${escapeHtml(recipient)}</strong> in <strong>${escapeHtml(cleanProject)}</strong>.
      </p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
        <tr>
          <td style="padding: 8px 12px; font-weight: 600; color: #334155; width: 140px;">Assigned To</td>
          <td style="padding: 8px 12px; color: #0f172a;">${escapeHtml(recipient)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: 600; color: #334155;">Assigned By</td>
          <td style="padding: 8px 12px; color: #0f172a;">${escapeHtml(cleanAssigner)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: 600; color: #334155;">Project</td>
          <td style="padding: 8px 12px; color: #0f172a;">${escapeHtml(cleanProject)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: 600; color: #334155;">Work / Task</td>
          <td style="padding: 8px 12px; color: #0f172a; font-weight: 600;">${escapeHtml(cleanTitle)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: 600; color: #334155; vertical-align: top;">Description</td>
          <td style="padding: 8px 12px; color: #0f172a; white-space: pre-line;">${escapeHtml(cleanDesc)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: 600; color: #334155;">Priority &amp; Stage</td>
          <td style="padding: 8px 12px; color: #0f172a;">${escapeHtml(priority || "Medium")} • ${escapeHtml(status || "Phase 1: Planning")}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: 600; color: #334155;">Deadline</td>
          <td style="padding: 8px 12px; color: #b45309; font-weight: 600;">${escapeHtml(cleanDeadline)}</td>
        </tr>
      </table>
      <p>
        <a href="${projectUrl}" style="display: inline-block; padding: 10px 18px; background: #4f46e5; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">
          View Task on Board
        </a>
      </p>
    </div>
  `;

  await transporter.sendMail({
    from: fromAddress,
    to: recipient,
    subject,
    text,
    html,
  });

  return { emailSent: true, emailError: "" };
}

export async function sendTaskActivityEmail({
  toEmail,
  actorName,
  actionLabel = "Task Updated",
  summary = "",
  projectId,
  projectTitle,
  taskTitle,
  taskDescription = "",
  status = "Phase 1: Planning",
  priority = "Medium",
  deadline = null,
}) {
  const recipient = normalizeEmail(toEmail);
  if (!recipient || !recipient.includes("@")) {
    return { emailSent: false, emailError: "Invalid recipient email" };
  }

  const { error, transporter, user } = createMailTransport();
  if (error || !transporter) {
    return { emailSent: false, emailError: error };
  }

  const baseUrl = (
    process.env.NEXTAUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

  const projectUrl = projectId
    ? `${baseUrl}/dashboard/projects/${encodeURIComponent(String(projectId))}`
    : `${baseUrl}/dashboard/projects`;

  const fromAddress = process.env.EMAIL_FROM || `"ProjectFlow" <${user}>`;
  const cleanProject = projectTitle || "Project";
  const cleanTitle = taskTitle || "Untitled Task";
  const cleanDesc =
    String(taskDescription || "").trim() || "No description provided";
  const cleanActor = actorName || "ProjectFlow";
  const cleanDeadline = formatDeadline(deadline);
  const cleanSummary = summary || actionLabel;

  const subject = `[${cleanProject}] ${actionLabel}: ${cleanTitle}`;

  const text = [
    `Hi ${recipient},`,
    ``,
    `${cleanActor} triggered "${actionLabel}" on ProjectFlow.`,
    `Details: ${cleanSummary}`,
    ``,
    `Project: ${cleanProject}`,
    `Task / Work: ${cleanTitle}`,
    `Description: ${cleanDesc}`,
    `Priority: ${priority || "Medium"}`,
    `Stage / Status: ${status || "Phase 1: Planning"}`,
    `Deadline: ${cleanDeadline}`,
    ``,
    `Open Project Board: ${projectUrl}`,
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #0f172a; max-width: 600px;">
      <h2 style="margin-bottom: 8px; color: #1e293b;">${escapeHtml(actionLabel)}</h2>
      <p style="margin-top: 0; color: #475569;">
        <strong>${escapeHtml(cleanActor)}</strong> — ${escapeHtml(cleanSummary)} in <strong>${escapeHtml(cleanProject)}</strong>.
      </p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
        <tr>
          <td style="padding: 8px 12px; font-weight: 600; color: #334155; width: 140px;">Project</td>
          <td style="padding: 8px 12px; color: #0f172a;">${escapeHtml(cleanProject)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: 600; color: #334155;">Work / Task</td>
          <td style="padding: 8px 12px; color: #0f172a; font-weight: 600;">${escapeHtml(cleanTitle)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: 600; color: #334155; vertical-align: top;">Description</td>
          <td style="padding: 8px 12px; color: #0f172a; white-space: pre-line;">${escapeHtml(cleanDesc)}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: 600; color: #334155;">Priority &amp; Stage</td>
          <td style="padding: 8px 12px; color: #0f172a;">${escapeHtml(priority || "Medium")} • ${escapeHtml(status || "Phase 1: Planning")}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: 600; color: #334155;">Deadline</td>
          <td style="padding: 8px 12px; color: #b45309; font-weight: 600;">${escapeHtml(cleanDeadline)}</td>
        </tr>
      </table>
      <p>
        <a href="${projectUrl}" style="display: inline-block; padding: 10px 18px; background: #4f46e5; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">
          Open Project Board
        </a>
      </p>
    </div>
  `;

  await transporter.sendMail({
    from: fromAddress,
    to: recipient,
    subject,
    text,
    html,
  });

  return { emailSent: true, emailError: "" };
}