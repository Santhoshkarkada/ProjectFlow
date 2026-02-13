import connectDB from "@/lib/db";
import User from "@/models/User";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    await connectDB();
    const { email } = await req.json();
    
    // Select only the _id to keep it light
    const user = await User.findOne({ email }).select("_id");
    
    console.log("User found?", user); // Helpful for debugging in terminal

    return NextResponse.json({ user });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ message: "Error checking user" }, { status: 500 });
  }
}