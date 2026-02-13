import mongoose from "mongoose";

const TaskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  status: { 
    type: String, 
    enum: ["To Do", "In Progress", "Done"], 
    default: "To Do" 
  },
  projectId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "Project",
    required: true
  },
}, { timestamps: true });

export default mongoose.models.Task || mongoose.model("Task", TaskSchema);