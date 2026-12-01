import mongoose from "mongoose";

const ProjectMemberSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    name: { type: String, default: "" },
    role: {
      type: String,
      enum: ["OWNER", "CO_OWNER", "CO-OWNER", "Co-Owner", "ADMIN", "MEMBER", "EMPLOYEE"],
      default: "MEMBER",
    },
    status: {
      type: String,
      enum: ["ACTIVE", "INVITED", "PENDING"],
      default: "ACTIVE",
    },
  },
  { _id: false }
);

const ProjectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    name: { type: String, trim: true },
    description: { type: String, default: "" },
    ownerEmail: { type: String, required: true, lowercase: true, trim: true },
    createdBy: { type: String, lowercase: true, trim: true },
    members: { type: [ProjectMemberSchema], default: [] },
    memberEmails: { type: [String], default: [] },
    phases: {
      type: [String],
      default: ["Phase 1: Planning", "Phase 2: Execution", "Phase 3: Review"],
    },
  },
  { timestamps: true }
);

export default mongoose.models.Project || mongoose.model("Project", ProjectSchema);