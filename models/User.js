import mongoose, { Schema } from "mongoose";

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    // Phase 1: Role-Based Access Control
    role: { 
      type: String, 
      enum: ["Owner", "Member", "Client"], 
      default: "Member" 
    },
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);
export default User;