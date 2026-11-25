import nodemailer from "nodemailer";

function createTransporter() {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    throw new Error("Missing EMAIL_USER or EMAIL_PASS in .env.local");
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
}

export async function sendProjectInviteEmail({
  to,
  invitedBy,
  projectTitle,
  role,
  acceptUrl,
}) {
  const transporter = createTransporter();
  const roleLabel = role === "read" ? "Read Only" : "Read & Write";

  await transporter.sendMail({
    from: `"ProjectFlow" <${process.env.EMAIL_USER}>`,
    to,
    replyTo: invitedBy,
    subject: `You're invited to join "${projectTitle}" on ProjectFlow`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111827; max-width: 560px;">
        <h2 style="margin-bottom: 8px;">Project Invitation</h2>
        <p>
          <strong>${invitedBy}</strong> invited you to collaborate on
          <strong>${projectTitle}</strong> with <strong>${roleLabel}</strong> access.
        </p>
        <p style="margin: 24px 0;">
          <a
            href="${acceptUrl}"
            style="display: inline-block; padding: 12px 20px; background-color: #4f46e5; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;"
          >
            Accept Invitation
          </a>
        </p>
        <p style="font-size: 12px; color: #6b7280;">
          If the button doesn't open, copy and paste this link into your browser:<br />
          <a href="${acceptUrl}" style="color: #4f46e5;">${acceptUrl}</a>
        </p>
      </div>
    `,
  });
}