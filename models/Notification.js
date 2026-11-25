import mongoose from "mongoose";

const NotificationSchema = new mongoose.Schema(
  {
    userEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    projectTitle: {
      type: String,
      required: true,
      trim: true,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      required: true,
    },
    taskTitle: {
      type: String,
      required: true,
      trim: true,
    },
    assignedBy: {
      type: String,
      default: "",
      lowercase: true,
      trim: true,
    },
    deadline: {
      type: Date,
      default: null,
    },
    type: {
      type: String,
      enum: ["task_assigned", "deadline_updated", "task_updated"],
      default: "task_assigned",
    },
    message: {
      type: String,
      required: true,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

export default mongoose.models.Notification ||
  mongoose.model("Notification", NotificationSchema);