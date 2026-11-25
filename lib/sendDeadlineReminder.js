import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendDeadlineReminderEmail({
  to,
  taskTitle,
  projectTitle,
  deadline,
  daysLeft,
}) {
  const formattedDate = new Date(deadline).toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });

  await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: `Reminder: "${taskTitle}" due in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`,
    text: [
      "Hi,",
      "",
      `This is a reminder that your task "${taskTitle}"${projectTitle ? ` in ${projectTitle}` : ""} is approaching its deadline.`,
      `Days remaining: ${daysLeft}`,
      `Deadline: ${formattedDate}`,
    ].join("\n"),
  });
}

export default sendDeadlineReminderEmail;