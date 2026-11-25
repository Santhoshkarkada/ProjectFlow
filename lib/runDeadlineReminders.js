import { connectMongoDB } from "@/lib/mongodb";
import Task from "@/models/Task";
import Project from "@/models/Project";
import Notification from "@/models/Notification";
import { sendDeadlineReminderEmail } from "@/lib/sendDeadlineReminder";

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const COMPLETED_STATUS_REGEX = /^(done|completed|complete|closed)$/i;

export async function runDeadlineReminders({ projectId = null, actorEmail = "system" } = {}) {
  await connectMongoDB();

  const now = new Date();
  const query = {
    assignedTo: { $nin: ["", null] },
    deadline: { $ne: null, $gt: now },
    reminderDays: { $exists: true, $not: { $size: 0 } },
  };
  if (projectId) {
    query.projectId = projectId;
  }

  const tasks = await Task.find(query).lean();
  let sentCount = 0;
  const errors = [];

  for (const task of tasks) {
    if (COMPLETED_STATUS_REGEX.test((task.status || "").trim())) {
      continue;
    }

    const msRemaining = new Date(task.deadline).getTime() - now.getTime();
    const daysRemaining = Math.ceil(msRemaining / MS_PER_DAY);

    const alreadySent = new Set(task.remindersSent || []);
    const dueThresholds = (task.reminderDays || []).filter(
      (threshold) => daysRemaining <= threshold && !alreadySent.has(threshold)
    );

    if (dueThresholds.length === 0) continue;

    const project = task.projectId
      ? await Project.findById(task.projectId).select("title").lean()
      : null;

    const thresholdToSend = Math.min(...dueThresholds);

    try {
      await sendDeadlineReminderEmail({
        to: task.assignedTo,
        taskTitle: task.title,
        projectTitle: project?.title || "",
        deadline: task.deadline,
        daysLeft: thresholdToSend,
      });

      await Task.updateOne(
        { _id: task._id },
        { $addToSet: { remindersSent: thresholdToSend } }
      );

      await Notification.create({
        userEmail: task.assignedTo,
        projectId: task.projectId,
        projectTitle: project?.title || "",
        taskId: task._id,
        taskTitle: task.title,
        assignedBy: actorEmail,
        deadline: task.deadline,
        type: "deadline_reminder",
        message: `Reminder: "${task.title}" is due in ${thresholdToSend} day${
          thresholdToSend === 1 ? "" : "s"
        }`,
      });

      sentCount += 1;
    } catch (err) {
      console.error(`Reminder failed for task ${task._id}:`, err);
      errors.push({
        taskId: String(task._id),
        title: task.title,
        reason: err?.message || "Failed to send email",
      });
    }
  }

  return {
    remindersSent: sentCount,
    failedCount: errors.length,
    errors,
  };
}