import mongoose from "mongoose";

const AuditLogSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.Mixed,
      index: true,
      default: null,
    },
    projectTitle: {
      type: String,
      default: "Project",
      trim: true,
    },
    taskId: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    taskTitle: {
      type: String,
      default: "",
      trim: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    detail: {
      type: String,
      default: "",
      trim: true,
    },
    message: {
      type: String,
      default: "",
      trim: true,
    },
    previousAssigneeEmail: {
      type: String,
      default: "",
      lowercase: true,
      trim: true,
    },
    newAssigneeEmail: {
      type: String,
      default: "",
      lowercase: true,
      trim: true,
    },
    assigneeEmail: {
      type: String,
      default: "",
      lowercase: true,
      trim: true,
    },
    previousStatus: {
      type: String,
      default: "",
      trim: true,
    },
    newStatus: {
      type: String,
      default: "",
      trim: true,
    },
    previousPriority: {
      type: String,
      default: "",
      trim: true,
    },
    newPriority: {
      type: String,
      default: "",
      trim: true,
    },
    targetEmail: {
      type: String,
      default: "",
      lowercase: true,
      trim: true,
    },
    role: {
      type: String,
      default: "",
      trim: true,
    },
    actorEmail: {
      type: String,
      default: "",
      lowercase: true,
      trim: true,
    },
  },
  {
    timestamps: true,
    strict: false,
  }
);

if (process.env.NODE_ENV !== "production" && mongoose.models.AuditLog) {
  delete mongoose.models.AuditLog;
}

export default mongoose.models.AuditLog ||
  mongoose.model("AuditLog", AuditLogSchema);