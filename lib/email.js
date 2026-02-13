import nodemailer from "nodemailer";

export async function sendInviteEmail(toEmail, inviterName, projectName) {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  const mailOptions = {
    from: `"ProjectFlow" <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: `You're invited to join ${projectName}`,
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #333;">You've been invited!</h2>
        <p><strong>${inviterName}</strong> has invited you to collaborate on the project <strong>"${projectName}"</strong>.</p>
        <p>Click the link below to accept the invitation and start tracking tasks:</p>
        <a href="${process.env.NEXTAUTH_URL}/dashboard" style="background-color: #000; color: #fff; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block; margin-top: 10px;">View Project</a>
        <p style="color: #888; font-size: 12px; margin-top: 20px;">If you don't have an account, please register with this email address first.</p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error("Error sending email:", error);
    return false;
  }
}