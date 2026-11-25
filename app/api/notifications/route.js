import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { connectMongoDB } from "@/lib/mongodb";
import Notification from "@/models/Notification";

function cleanEmail(val) {
  return String(val || "").toLowerCase().trim();
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectMongoDB();
    const userEmail = cleanEmail(session.user.email);

    const notifications = await Notification.find({
      userEmail: { $regex: new RegExp(`^${escapeRegExp(userEmail)}$`, "i") },
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const normalized = notifications.map((n) => ({
      ...n,
      read: Boolean(n.read ?? n.isRead),
    }));

    return NextResponse.json({ notifications: normalized }, { status: 200 });
  } catch (error) {
    console.error("Error loading notifications:", error);
    return NextResponse.json(
      { message: "Failed to load notifications" },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectMongoDB();
    const userEmail = cleanEmail(session.user.email);
    const body = await request.json();

    const ownerFilter = {
      userEmail: { $regex: new RegExp(`^${escapeRegExp(userEmail)}$`, "i") },
    };

    if (body.markAllRead) {
      await Notification.updateMany(ownerFilter, {
        $set: { read: true, isRead: true },
      });
      return NextResponse.json({ ok: true, allRead: true }, { status: 200 });
    }

    const notificationId = String(body.notificationId || "").trim();
    if (!notificationId) {
      return NextResponse.json(
        { message: "notificationId or markAllRead is required" },
        { status: 400 }
      );
    }

    const updated = await Notification.findOneAndUpdate(
      { _id: notificationId, ...ownerFilter },
      { $set: { read: true, isRead: true } },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json(
        { message: "Notification not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        notification: {
          ...updated.toObject(),
          read: true,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error updating notification:", error);
    return NextResponse.json(
      { message: "Failed to update notification" },
      { status: 500 }
    );
  }
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}