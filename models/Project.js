import mongoose from "mongoose";

const MemberSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    role: {
      type: String,
      enum: ["read", "write"],
      default: "write",
    },
  },
  { _id: false }
);

const PendingInviteSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    role: {
      type: String,
      enum: ["read", "write"],
      default: "write",
    },
    token: {
      type: String,
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const ProjectSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    owner: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    steps: {
      type: [String],
      default: ["To Do", "In Progress", "Done"],
    },
    members: {
      type: [MemberSchema],
      default: [],
    },
    pendingInvites: {
      type: [PendingInviteSchema],
      default: [],
    },
  },
  { timestamps: true }
);

export default mongoose.models.Project || mongoose.model("Project", ProjectSchema);