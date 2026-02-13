import mongoose from "mongoose";

const ProjectSchema = new mongoose.Schema({
  title: String,
  description: String,
  owner: String, // Email of the creator
  members: [String], // Array of emails: ["friend@gmail.com", "dev@gmail.com"]
}, { timestamps: true });

export default mongoose.models.Project || mongoose.model("Project", ProjectSchema);