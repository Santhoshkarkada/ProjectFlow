import { connectMongoDB } from "@/lib/mongodb";
import User from "@/models/User";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    await connectMongoDB();
    const { email } = await req.json();
    
    // We use .select("_id") to make the query faster and lighter 
    // since we only need to know IF they exist, not all their data
    const user = await User.findOne({ email }).select("_id");
    
    console.log("user: ", user);
    return NextResponse.json({ user });
  } catch (error) {
    console.log("Error checking if user exists: ", error);
    return NextResponse.json({ message: "An error occurred" }, { status: 500 });
  }
}