import mongoose from "mongoose";

const AuditLogSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    projectTitle: {
      type: String,
      required: true,
    },
    actorEmail: {
      type: String,
      required: true,
      index: true,
    },
    actorRole: {
      type: String,
      required: true,
    },
    action: {
      type: String,
      required: true,
      index: true,
    },
    targetEmail: {
      type: String,
      default: "",
    },
    taskId: {
      type: String,
      default: "",
    },
    taskTitle: {
      type: String,
      default: "",
    },
    details: {
      type: String,
      required: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

function blockMutation() {
  throw new Error("Audit logs are immutable and cannot be modified or deleted.");
}

AuditLogSchema.pre(
  ["updateOne", "updateMany", "findOneAndUpdate", "replaceOne"],
  blockMutation
);
AuditLogSchema.pre(
  ["deleteOne", "deleteMany", "findOneAndDelete", "findOneAndRemove"],
  blockMutation
);

export default mongoose.models.AuditLog ||
  mongoose.model("AuditLog", AuditLogSchema);