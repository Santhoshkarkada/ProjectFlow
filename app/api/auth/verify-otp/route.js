import crypto from "crypto";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { connectMongoDB } from "@/lib/mongodb";
import User from "@/models/User";
import EmailVerification from "@/models/EmailVerification";
import { normalizeEmail, hashOtp } from "@/lib/emailVerification";

export async function POST(req) {
  try {
    await connectMongoDB();
    const body = await req.json();

    const email = normalizeEmail(body?.email);
    const otp = String(body?.otp || "").trim();
    const nameInput = String(body?.name || "").trim();
    const passwordInput = String(body?.password || "");

    if (!email || !otp) {
      return NextResponse.json(
        { message: "Email and verification code are required." },
        { status: 400 }
      );
    }

    const record = await EmailVerification.findOne({ email });
    if (!record) {
      return NextResponse.json(
        { message: "No verification code found. Please request a new code." },
        { status: 400 }
      );
    }

    if (new Date(record.expiresAt).getTime() < Date.now()) {
      await EmailVerification.deleteOne({ _id: record._id });
      return NextResponse.json(
        { message: "Verification code expired. Please request a new one." },
        { status: 400 }
      );
    }

    if (record.attempts >= 5) {
      await EmailVerification.deleteOne({ _id: record._id });
      return NextResponse.json(
        { message: "Too many invalid attempts. Please request a new code." },
        { status: 429 }
      );
    }

    const expectedHash = record.otpHash;
    const actualHash = hashOtp(email, otp);

    const isMatch =
      expectedHash.length === actualHash.length &&
      crypto.timingSafeEqual(
        Buffer.from(expectedHash, "hex"),
        Buffer.from(actualHash, "hex")
      );

    if (!isMatch) {
      record.attempts += 1;
      await record.save();
      return NextResponse.json(
        { message: "Invalid verification code." },
        { status: 400 }
      );
    }

    const existingUser = await User.findOne({ email }).lean();
    if (existingUser) {
      await EmailVerification.deleteOne({ _id: record._id });
      return NextResponse.json(
        { message: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const finalPasswordHash = passwordInput
      ? await bcrypt.hash(passwordInput, 10)
      : record.passwordHash || (await bcrypt.hash(crypto.randomUUID(), 10));

    const user = await User.create({
      name: nameInput || record.name || email.split("@")[0],
      email,
      password: finalPasswordHash,
      emailVerified: true,
      emailVerifiedAt: new Date(),
    });

    await EmailVerification.deleteOne({ _id: record._id });

    return NextResponse.json(
      {
        message: "Email verified and account created.",
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          emailVerified: true,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to verify email." },
      { status: 500 }
    );
  }
}