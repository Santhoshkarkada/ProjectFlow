import crypto from "crypto";
import dns from "dns/promises";
import nodemailer from "nodemailer";

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "tempmail.com",
  "10minutemail.com",
  "throwaway.email",
  "yopmail.com",
  "getnada.com",
  "sharklasers.com",
]);

export function normalizeEmail(val) {
  return String(val || "").toLowerCase().trim();
}

export function isValidEmailFormat(email) {
  const clean = normalizeEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

export async function hasDeliverableDomain(email) {
  const clean = normalizeEmail(email);
  if (!isValidEmailFormat(clean)) return false;

  const domain = clean.split("@")[1];
  if (!domain || DISPOSABLE_DOMAINS.has(domain)) return false;

  try {
    const mxRecords = await dns.resolveMx(domain);
    if (Array.isArray(mxRecords) && mxRecords.length > 0) return true;
  } catch {
    // Fallback to A/AAAA check for domains without explicit MX
  }

  try {
    const [aRecords, aaaaRecords] = await Promise.allSettled([
      dns.resolve4(domain),
      dns.resolve6(domain),
    ]);
    const hasA = aRecords.status === "fulfilled" && aRecords.value.length > 0;
    const hasAAAA =
      aaaaRecords.status === "fulfilled" && aaaaRecords.value.length > 0;
    return hasA || hasAAAA;
  } catch {
    return false;
  }
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 999999));
}

export function hashOtp(email, code) {
  const secret = process.env.NEXTAUTH_SECRET || "projectflow-otp-secret";
  return crypto
    .createHmac("sha256", secret)
    .update(`${normalizeEmail(email)}:${String(code).trim()}`)
    .digest("hex");
}

export async function sendVerificationOtpEmail({ toEmail, code, name = "" }) {
  const recipient = normalizeEmail(toEmail);
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  if (!user || !pass) {
    throw new Error("EMAIL_USER or EMAIL_PASS is missing in .env");
  }

  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || 587);

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const fromAddress = process.env.EMAIL_FROM || `"ProjectFlow" <${user}>`;
  const greeting = name ? `Hi ${name},` : `Hi,`;

  await transporter.sendMail({
    from: fromAddress,
    to: recipient,
    subject: "Verify your email for ProjectFlow",
    text: [
      greeting,
      ``,
      `Your ProjectFlow email verification code is: ${code}`,
      `This code expires in 10 minutes.`,
      ``,
      `If you did not request this code, you can ignore this email.`,
    ].join("\n"),
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #0f172a; max-width: 480px;">
        <h2 style="margin-bottom: 8px; color: #1e293b;">Verify Your Email</h2>
        <p style="margin-top: 0; color: #475569;">${greeting}</p>
        <p style="color: #475569;">Enter this verification code to complete your ProjectFlow registration:</p>
        <div style="margin: 18px 0; padding: 14px 20px; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 24px; font-weight: 700; letter-spacing: 6px; text-align: center; color: #0f172a;">
          ${code}
        </div>
        <p style="font-size: 12px; color: #64748b;">Expires in 10 minutes. If you didn't request this, ignore this email.</p>
      </div>
    `,
  });
}
export async function sendPasswordResetOtpEmail({ toEmail, code }) {
  const recipient = normalizeEmail(toEmail);
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  if (!user || !pass) {
    throw new Error("EMAIL_USER or EMAIL_PASS is missing in .env");
  }

  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || 587);

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const fromAddress = process.env.EMAIL_FROM || `"ProjectFlow" <${user}>`;

  await transporter.sendMail({
    from: fromAddress,
    to: recipient,
    subject: "Reset your ProjectFlow password",
    text: [
      `Hi,`,
      ``,
      `Your ProjectFlow password reset code is: ${code}`,
      `This code expires in 10 minutes.`,
      ``,
      `If you did not request a password reset, you can safely ignore this email.`,
    ].join("\n"),
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #0f172a; max-width: 480px;">
        <h2 style="margin-bottom: 8px; color: #1e293b;">Reset Your Password</h2>
        <p style="color: #475569;">Use the verification code below to set a new password for your ProjectFlow account:</p>
        <div style="margin: 18px 0; padding: 14px 20px; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 24px; font-weight: 700; letter-spacing: 6px; text-align: center; color: #0f172a;">
          ${code}
        </div>
        <p style="font-size: 12px; color: #64748b;">Expires in 10 minutes. If you didn't request this, ignore this email.</p>
      </div>
    `,
  });
}