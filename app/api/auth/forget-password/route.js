import { NextResponse } from "next/server";
import { connectMongoDB } from "@/lib/mongodb";
import User from "@/models/User";
import EmailVerification from "@/models/EmailVerification";
import {
  normalizeEmail,
  isValidEmailFormat,
  generateOtpCode,
  hashOtp,
  sendPasswordResetOtpEmail,
} from "@/lib/emailVerification";

export async function POST(req) {
  try {
    await connectMongoDB();
    const body = await req.json();
    const email = normalizeEmail(body?.email);

    if (!isValidEmailFormat(email)) {
      return NextResponse.json(
        { message: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const user = await User.findOne({ email }).lean();

    if (user) {
      const code = generateOtpCode();
      const otpHash = hashOtp(email, code);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      await EmailVerification.findOneAndUpdate(
        { email, purpose: "RESET_PASSWORD" },
        {
          $set: {
            email,
            purpose: "RESET_PASSWORD",
            otpHash,
            expiresAt,
            attempts: 0,
          },
        },
        { upsert: true, returnDocument: "after" }
      );

      await sendPasswordResetOtpEmail({ toEmail: email, code });
    }

    return NextResponse.json(
      {
        message:
          "If an account exists for that email, a 6-digit reset code has been sent.",
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to process password reset request." },
      { status: 500 }
    );
  }
}