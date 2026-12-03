import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import User from "@/models/User";

const DEFAULT_PREFS = {
  taskAssigned: true,
  taskMentioned: true,
  taskStatusChanged: true,
  taskDeleted: true,
  deadlineReminders: true,
};

export async function GET() {
  try {
    await connectMongoDB();
    const session = await getServerSession(authOptions);
    const email = session?.user?.email?.toLowerCase().trim();

    if (!email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const user = await User.findOne({ email }).lean();
    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    return NextResponse.json(
      {
        profile: {
          name: user.name || "",
          email: user.email,
          emailVerified: Boolean(user.emailVerified),
        },
        preferences: {
          ...DEFAULT_PREFS,
          ...(user.notificationPreferences || {}),
        },
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to load settings" },
      { status: 500 }
    );
  }
}

export async function PATCH(req) {
  try {
    await connectMongoDB();
    const session = await getServerSession(authOptions);
    const email = session?.user?.email?.toLowerCase().trim();

    if (!email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const name =
      typeof body?.name === "string" ? body.name.trim().slice(0, 80) : undefined;
    const incomingPrefs =
      body?.preferences && typeof body.preferences === "object"
        ? body.preferences
        : {};

    const cleanPrefs = {};
    for (const key of Object.keys(DEFAULT_PREFS)) {
      if (typeof incomingPrefs[key] === "boolean") {
        cleanPrefs[`notificationPreferences.${key}`] = incomingPrefs[key];
      }
    }

    const updateDoc = { $set: { ...cleanPrefs } };
    if (name !== undefined) {
      updateDoc.$set.name = name;
    }

    const updated = await User.findOneAndUpdate({ email }, updateDoc, {
      new: true,
    }).lean();

    if (!updated) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    return NextResponse.json(
      {
        message: "Settings saved.",
        profile: {
          name: updated.name || "",
          email: updated.email,
          emailVerified: Boolean(updated.emailVerified),
        },
        preferences: {
          ...DEFAULT_PREFS,
          ...(updated.notificationPreferences || {}),
        },
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err?.message || "Failed to update settings" },
      { status: 500 }
    );
  }
}