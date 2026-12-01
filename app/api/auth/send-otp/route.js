import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { connectMongoDB } from "@/lib/mongodb";
import User from "@/models/User";
import EmailVerification from "@/models/EmailVerification";
import {
  normalizeEmail,
  isValidEmailFormat,
  hasDeliverableDomain,
  generateOtpCode,
  hashOtp,
  sendVerificationOtpEmail,
} from "@/lib/emailVerification";

export async function POST(req) {
  try {
    await connectMongoDB();
    const body = await req.json();

    const email = normalizeEmail(body?.email);
    const name = String(body?.name || "").trim();
    const password = String(body?.password || "");

    if (!isValidEmailFormat(email)) {
      return NextResponse.json(
        { message: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const deliverable = await hasDeliverableDomain(email);
    if (!deliverable) {
      return NextResponse.json(
        {
          message:
            "This email domain cannot receive emails or is not allowed.",
        },
        { status: 400 }
      );
    }

    const existingUser = await User.findOne({ email }).lean();
    if (existingUser) {
      return NextResponse.json(
        { message: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const code = generateOtpCode();
    const otpHash = hashOtp(email, code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const passwordHash = password ? await bcrypt.hash(password, 10) : "";

    await EmailVerification.findOneAndUpdate(
      { email },
      {
        $set: {
          email,
          name: name || email.split("@")[0],
          passwordHash,
          otpHash,
          expiresAt,
          attempts: 0,
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    await sendVerificationOtpEmail({
      toEmail: email,
      code,
      name,
    });

    return NextResponse.json(
      {
        message: "Verification code sent to your email.",
        expiresInMinutes: 10,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to send verification code." },
      { status: 500 }
    );
  }
}