import mongoose from "mongoose";

const SubtaskSchema = new mongoose.Schema(
  {
    id: { type: String },
    title: { type: String, required: true, trim: true },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const CommentSchema = new mongoose.Schema(
  {
    id: { type: String },
    text: { type: String, required: true, trim: true },
    authorEmail: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const TaskSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    notes: { type: String, default: "" },
    description: { type: String, default: "" },
    status: { type: String, default: "Phase 1: Planning" },
    stage: { type: String, default: "Phase 1: Planning" },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High"],
      default: "Medium",
    },
    assigneeEmail: { type: String, default: "", lowercase: true, trim: true },
    deadline: { type: Date, default: null },
    subtasks: { type: [SubtaskSchema], default: [] },
    comments: { type: [CommentSchema], default: [] },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.models.Task || mongoose.model("Task", TaskSchema);