import { NextResponse } from "next/server";
import { runDeadlineReminders } from "@/lib/runDeadlineReminders";

export async function GET(req) {
  const authHeader = req.headers.get("authorization");
  if (
    process.env.CRON_SECRET &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await runDeadlineReminders({ actorEmail: "cron" });
    return NextResponse.json({ ok: true, ...result }, { status: 200 });
  } catch (error) {
    console.error("Error running deadline reminders cron:", error);
    return NextResponse.json(
      { message: "Failed to process deadline reminders" },
      { status: 500 }
    );
  }
}